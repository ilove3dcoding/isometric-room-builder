import * as THREE from "three";
import type { Placement } from "../../catalog/catalog";
import type { Vec3 } from "../../store/roomSlice";
import { FLOOR_Y, GRID_STEP, WALL_ITEM_MAX_Y, WALL_ITEM_MIN_Y } from "../constants";
import {
  Footprint,
  isInsideBounds,
  rectsOverlap,
  ROOM_BOUNDS,
  Vec2,
  worldCorners,
} from "./footprint";
import { sceneRegistry, SceneEntry } from "./registry";

export interface Transform {
  position: Vec3;
  rotationY: number;
}

/** Shape of the item being placed (registry entry minus the live object) */
export type Shape = Pick<SceneEntry, "placement" | "footprint" | "minY" | "maxY">;

export interface Resolved extends Transform {
  /** Set for surface items: the item they stand on */
  supportUid?: string;
}

const yawEuler = new THREE.Euler(0, 0, 0, "YXZ");

/** Yaw from the quaternion: Euler XYZ `rotation.y` breaks past ±90° */
export const getYaw = (object: THREE.Object3D) =>
  yawEuler.setFromQuaternion(object.quaternion, "YXZ").y;

export const canRotate = (placement: Placement) => placement !== "wall";

/** Wall items face +Z in pivot space: yaw 0 → slide along X (back wall), ±90° → along Z */
export const wallSlideAxis = (rotationY: number): "x" | "z" =>
  Math.abs(Math.sin(rotationY)) > 0.5 ? "z" : "x";

const entryCorners = (entry: SceneEntry) => {
  const { object } = entry;
  return worldCorners(
    entry.footprint,
    [object.position.x, object.position.y, object.position.z],
    getYaw(object)
  );
};

const pointInConvex = ([px, pz]: Vec2, poly: readonly Vec2[]) => {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % poly.length];
    const cross = (bx - ax) * (pz - az) - (bz - az) * (px - ax);
    if (Math.abs(cross) < 1e-6) continue;
    const s = Math.sign(cross);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
};

const overlapsAny = (
  corners: readonly Vec2[],
  excludeUid: string | undefined,
  filter: (uid: string, entry: SceneEntry) => boolean
) => {
  for (const [uid, entry] of sceneRegistry) {
    if (uid === excludeUid || !filter(uid, entry)) continue;
    if (rectsOverlap(corners, entryCorners(entry))) return true;
  }
  return false;
};

/** World Y range of a mounted item */
const entryYRange = (entry: SceneEntry): [number, number] => [
  entry.object.position.y + entry.minY,
  entry.object.position.y + entry.maxY,
];

/**
 * 3D test against items that take up volume (everything except rugs): footprints overlap
 * and height ranges overlap. Wall items use it against each other (same wall or across the
 * corner) and against furniture: a commode must not cut through a window frame.
 */
const overlaps3D = (
  corners: readonly Vec2[],
  [minY, maxY]: [number, number],
  excludeUid: string | undefined,
  filter: (entry: SceneEntry) => boolean
) => {
  for (const [uid, entry] of sceneRegistry) {
    if (uid === excludeUid || !filter(entry)) continue;
    const [otherMin, otherMax] = entryYRange(entry);
    if (Math.min(maxY, otherMax) - Math.max(minY, otherMin) <= 1e-4) continue;
    if (rectsOverlap(corners, entryCorners(entry))) return true;
  }
  return false;
};

const isWallEntry = (entry: SceneEntry) => entry.placement === "wall";
const isSolidEntry = (entry: SceneEntry) => entry.placement !== "flat";

/** Share of an item allowed to hang over the edge of its support (per side) */
const SUPPORT_OVERHANG = 0.2;

/** Footprint shrunk around its center: the part that must rest on the support (k = 1: a point) */
const restingFootprint = (fp: Footprint, shrink = 2 * SUPPORT_OVERHANG): Footprint => {
  const cx = (fp.minX + fp.maxX) / 2;
  const cz = (fp.minZ + fp.maxZ) / 2;
  const k = 1 - shrink;
  const hx = ((fp.maxX - fp.minX) / 2) * k;
  const hz = ((fp.maxZ - fp.minZ) / 2) * k;
  return { minX: cx - hx, maxX: cx + hx, minZ: cz - hz, maxZ: cz + hz };
};

const footprintArea = (fp: Footprint) => (fp.maxX - fp.minX) * (fp.maxZ - fp.minZ);

/**
 * Supports the item can rest on, highest first. Large supports (tables) must hold the item's
 * resting footprint; small ones (a book under a book) only its center — a stack of equal books
 * could otherwise never be built with grid snapping.
 */
const findSupport = (
  resting: readonly Vec2[],
  center: Vec2,
  itemArea: number,
  excludeUid?: string
) => {
  let best: { uid: string; top: number } | undefined;
  for (const [uid, entry] of sceneRegistry) {
    if (uid === excludeUid || !entry.isSupport) continue;
    const top = entryCorners(entry);
    if (!pointInConvex(center, top)) continue;
    const small = footprintArea(entry.footprint) < itemArea * 2;
    if (!small && !resting.every((corner) => pointInConvex(corner, top))) continue;
    const topY = entry.object.position.y + entry.maxY;
    if (!best || topY > best.top) best = { uid, top: topY };
  }
  return best;
};

/** Things standing on the floor: floor items and surface items put down on the floor */
const standsOnFloor = (_uid: string, entry: SceneEntry) =>
  entry.placement === "floor" || (entry.placement === "surface" && !entry.supportUid);

/** Surface items currently standing on `supportUid` */
const isOnSupport = (supportUid: string) => (_uid: string, entry: SceneEntry) =>
  entry.placement === "surface" && entry.supportUid === supportUid;

/**
 * Validates a candidate transform and resolves the dependent coordinates
 * (y for floor / surface items, support for surface items). Returns null if invalid.
 */
export const resolvePlacement = (
  shape: Shape,
  candidate: Transform,
  excludeUid?: string,
  /** Surface items: may stand on the floor when there is no support under them */
  allowFloor = true
): Resolved | null => {
  const { position, rotationY } = candidate;
  const corners = worldCorners(shape.footprint, position, rotationY);

  switch (shape.placement) {
    case "floor": {
      if (!isInsideBounds(corners, ROOM_BOUNDS)) return null;
      if (overlapsAny(corners, excludeUid, standsOnFloor)) return null;
      const yRange: [number, number] = [FLOOR_Y + shape.minY, FLOOR_Y + shape.maxY];
      if (overlaps3D(corners, yRange, excludeUid, isWallEntry)) return null;
      return { position: [position[0], FLOOR_Y, position[2]], rotationY };
    }

    case "flat":
      return isInsideBounds(corners, ROOM_BOUNDS)
        ? { position: [position[0], FLOOR_Y, position[2]], rotationY }
        : null;

    case "wall": {
      const axis = wallSlideAxis(rotationY);
      const bounds: Footprint =
        axis === "x"
          ? { ...ROOM_BOUNDS, minZ: -Infinity, maxZ: Infinity }
          : { ...ROOM_BOUNDS, minX: -Infinity, maxX: Infinity };
      if (!isInsideBounds(corners, bounds)) return null;
      const y = position[1];
      const yRange: [number, number] = [y + shape.minY, y + shape.maxY];
      if (yRange[0] < WALL_ITEM_MIN_Y || yRange[1] > WALL_ITEM_MAX_Y) return null;
      if (overlaps3D(corners, yRange, excludeUid, isSolidEntry)) return null;
      return { position: [...position], rotationY };
    }

    case "surface": {
      const resting = worldCorners(restingFootprint(shape.footprint), position, rotationY);
      const center = worldCorners(restingFootprint(shape.footprint, 1), position, rotationY)[0];
      const support = findSupport(resting, center, footprintArea(shape.footprint), excludeUid);
      if (!support) {
        // Plants, lamps, books: fine on the floor too, like any floor item
        if (!allowFloor || !isInsideBounds(corners, ROOM_BOUNDS)) return null;
        if (overlapsAny(corners, excludeUid, standsOnFloor)) return null;
        const floorRange: [number, number] = [FLOOR_Y + shape.minY, FLOOR_Y + shape.maxY];
        if (overlaps3D(corners, floorRange, excludeUid, isWallEntry)) return null;
        return { position: [position[0], FLOOR_Y, position[2]], rotationY };
      }
      if (overlapsAny(corners, excludeUid, isOnSupport(support.uid))) return null;
      const yRange: [number, number] = [support.top + shape.minY, support.top + shape.maxY];
      if (overlaps3D(corners, yRange, excludeUid, isWallEntry)) return null;
      return {
        position: [position[0], support.top, position[2]],
        rotationY,
        supportUid: support.uid,
      };
    }
  }
};

/** Shape of a mounted item */
export const shapeOf = (uid: string): Shape | undefined => sceneRegistry.get(uid);

/**
 * Resolve a drag step: accept the candidate, or slide along one axis,
 * or stay at the last valid transform.
 */
export const resolveMove = (
  uid: string,
  candidate: Vec3,
  last: Resolved
): Resolved => {
  const shape = shapeOf(uid);
  if (!shape) return last;
  const [lx, ly, lz] = last.position;
  const [cx, cy, cz] = candidate;
  // Slide along one axis when the full step is blocked (y matters for wall items only)
  const options: Vec3[] = [
    candidate,
    [cx, cy, lz],
    [lx, cy, cz],
    [cx, ly, cz],
    [lx, cy, lz],
    [lx, ly, lz],
  ];
  for (const position of options) {
    const resolved = resolvePlacement(shape, { position, rotationY: last.rotationY }, uid);
    if (resolved) return resolved;
  }
  return last;
};

/**
 * The two walls form an L around the corner (minX, minZ). Unfolding it into one strip,
 * a wall item dragged past the corner continues on the other wall at the same distance.
 * `candidate` is expressed in the frame of the wall the drag started on.
 */
export const foldAcrossCorner = (candidate: Vec3, start: Transform): Transform => {
  const corner = ROOM_BOUNDS.minX; // the room is symmetric: minX === minZ
  const [x, y, z] = candidate;
  const axis = wallSlideAxis(start.rotationY);
  if (axis === "x" && x < corner) {
    // back wall (z = const) -> side wall; keep the depth offset from the wall
    return { position: [z, y, 2 * corner - x], rotationY: Math.PI / 2 };
  }
  if (axis === "z" && z < corner) {
    // side wall (x = const) -> back wall
    return { position: [2 * corner - z, y, x], rotationY: 0 };
  }
  return { position: candidate, rotationY: start.rotationY };
};

/** Drag step for wall items: may switch walls; falls back to keeping the height, then to last */
export const resolveWallMove = (
  uid: string,
  candidate: Vec3,
  start: Transform,
  last: Resolved
): Resolved => {
  const shape = shapeOf(uid);
  if (!shape) return last;
  const options: Vec3[] = [candidate, [candidate[0], last.position[1], candidate[2]]];
  for (const option of options) {
    const resolved = resolvePlacement(shape, foldAcrossCorner(option, start), uid);
    if (resolved) return resolved;
  }
  return last;
};

const SEARCH_STEP = GRID_STEP * 2;

/**
 * Same spot on the other wall. The room is symmetric about the x = z diagonal
 * (both inner wall faces at −1.55), so mirroring swaps x/z and the wall yaw (0 ↔ 90°).
 */
const mirrorToOtherWall = ({ position: [x, y, z], rotationY }: Transform): Transform => ({
  position: [z, y, x],
  rotationY: wallSlideAxis(rotationY) === "x" ? Math.PI / 2 : 0,
});
const ROTATION_OFFSETS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

interface SearchOptions {
  /** Keep the origin rotation (no 90° alternatives) */
  fixedRotation?: boolean;
  /** Max distance from the origin along each axis */
  maxDistance?: number;
  /** Surface items: only spots on a support (tables first, the floor as a separate pass) */
  supportsOnly?: boolean;
}

/**
 * Closest valid transform to `origin` (rings of growing radius on a grid).
 * Returns null when there is no room for this shape.
 */
export const findFreeSpot = (
  shape: Shape,
  excludeUid: string,
  origin: Transform,
  { fixedRotation = false, maxDistance, supportsOnly = false }: SearchOptions = {}
): Resolved | null => {
  const span =
    maxDistance ??
    Math.max(ROOM_BOUNDS.maxX - ROOM_BOUNDS.minX, ROOM_BOUNDS.maxZ - ROOM_BOUNDS.minZ);
  const maxRing = Math.ceil(span / SEARCH_STEP);
  const isWall = shape.placement === "wall";

  // Starting transforms, in order of preference
  const starts: Transform[] = isWall
    ? [origin, ...(fixedRotation ? [] : [mirrorToOtherWall(origin)])]
    : canRotate(shape.placement) && !fixedRotation
      ? ROTATION_OFFSETS.map((offset) => ({ ...origin, rotationY: origin.rotationY + offset }))
      : [origin];

  for (const start of starts) {
    // Wall items: grid in the wall plane (along the wall × height); others: floor plane
    const slide = isWall ? wallSlideAxis(start.rotationY) : null;
    for (let ring = 0; ring <= maxRing; ring++) {
      const cells: [number, number][] = [];
      for (let i = -ring; i <= ring; i++) {
        for (let k = -ring; k <= ring; k++) {
          if (Math.max(Math.abs(i), Math.abs(k)) === ring) cells.push([i, k]);
        }
      }
      cells.sort((a, b) => a[0] ** 2 + a[1] ** 2 - (b[0] ** 2 + b[1] ** 2));

      for (const [i, k] of cells) {
        const [x, y, z] = start.position;
        const u = i * SEARCH_STEP;
        const v = k * SEARCH_STEP;
        const position: Vec3 =
          slide === "x" ? [x + u, y + v, z] : slide === "z" ? [x, y + v, z + u] : [x + u, y, z + v];
        const resolved = resolvePlacement(
          shape,
          { position, rotationY: start.rotationY },
          excludeUid,
          !supportsOnly
        );
        if (resolved) return resolved;
      }
    }
  }
  return null;
};

const NUDGE_DISTANCE = 0.3;

/** Rotate in place, or nudge to the nearest free spot within NUDGE_DISTANCE */
export const resolveRotation = (uid: string, target: Transform): Resolved | null => {
  const shape = shapeOf(uid);
  if (!shape || !canRotate(shape.placement)) return null;
  return (
    resolvePlacement(shape, target, uid) ??
    findFreeSpot(shape, uid, target, { fixedRotation: true, maxDistance: NUDGE_DISTANCE })
  );
};
