import * as THREE from "three";
import type { Placement } from "../../catalog/catalog";
import type { Vec3 } from "../../store/roomSlice";
import { GRID_STEP } from "../constants";
import {
  Footprint,
  isInsideBounds,
  rectsOverlap,
  ROOM_BOUNDS,
  worldCorners,
} from "./footprint";
import { sceneRegistry } from "./registry";

export interface Transform {
  position: Vec3;
  rotationY: number;
}

interface Candidate extends Transform {
  footprint: Footprint;
  placement: Placement;
}

/** Only free-standing floor items block each other (rugs, wall and surface items don't) */
const collides = (placement: Placement) => placement === "floor";

/** Wall items slide along their wall: the thinnest footprint axis is the wall normal */
export const wallSlideAxis = (fp: Footprint): "x" | "z" =>
  fp.maxX - fp.minX < fp.maxZ - fp.minZ ? "z" : "x";

export const canRotate = (placement: Placement) => placement !== "wall";

const yawEuler = new THREE.Euler(0, 0, 0, "YXZ");

/** Yaw from the quaternion: Euler XYZ `rotation.y` breaks past ±90° */
export const getYaw = (object: THREE.Object3D) =>
  yawEuler.setFromQuaternion(object.quaternion, "YXZ").y;

/** Wall items only need to stay within the wall's length, not the floor rect */
const boundsFor = (candidate: Candidate): Footprint => {
  if (candidate.placement !== "wall") return ROOM_BOUNDS;
  return wallSlideAxis(candidate.footprint) === "x"
    ? { ...ROOM_BOUNDS, minZ: -Infinity, maxZ: Infinity }
    : { ...ROOM_BOUNDS, minX: -Infinity, maxX: Infinity };
};

/** Bounds + collision check against every other mounted item */
export const isValidPlacement = (candidate: Candidate, excludeUid?: string) => {
  const corners = worldCorners(candidate.footprint, candidate.position, candidate.rotationY);
  if (!isInsideBounds(corners, boundsFor(candidate))) return false;
  if (!collides(candidate.placement)) return true;

  for (const [uid, entry] of sceneRegistry) {
    if (uid === excludeUid || !collides(entry.placement)) continue;
    const { object } = entry;
    const other = worldCorners(
      entry.footprint,
      [object.position.x, object.position.y, object.position.z],
      getYaw(object)
    );
    if (rectsOverlap(corners, other)) return false;
  }
  return true;
};

/** Valid placement check for an already-mounted item (uses its registered footprint) */
export const isValidTransform = (uid: string, transform: Transform) => {
  const entry = sceneRegistry.get(uid);
  if (!entry) return false;
  return isValidPlacement(
    { ...transform, footprint: entry.footprint, placement: entry.placement },
    uid
  );
};

/**
 * Resolve a drag step: accept the candidate, or slide along one axis,
 * or stay at the last valid position.
 */
export const resolveMove = (
  uid: string,
  candidate: Vec3,
  lastValid: Vec3,
  rotationY: number
): Vec3 => {
  const options: Vec3[] = [
    candidate,
    [candidate[0], lastValid[1], lastValid[2]],
    [lastValid[0], lastValid[1], candidate[2]],
  ];
  return (
    options.find((position) => isValidTransform(uid, { position, rotationY })) ?? lastValid
  );
};

const SEARCH_STEP = GRID_STEP * 2;
const ROTATIONS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

/**
 * Closest free transform to `origin` (rings of growing radius on a grid).
 * Returns null when the room is full for this footprint.
 */
export const findFreeSpot = (
  footprint: Footprint,
  placement: Placement,
  excludeUid: string,
  origin: Vec3 = [0, 0, 0]
): Transform | null => {
  const span = Math.max(
    ROOM_BOUNDS.maxX - ROOM_BOUNDS.minX,
    ROOM_BOUNDS.maxZ - ROOM_BOUNDS.minZ
  );
  const maxRing = Math.ceil(span / SEARCH_STEP);
  const rotations = canRotate(placement) ? ROTATIONS : [0];
  const axis = placement === "wall" ? wallSlideAxis(footprint) : null;

  for (const rotationY of rotations) {
    for (let ring = 0; ring <= maxRing; ring++) {
      // Collect the ring cells and try the nearest ones first
      const cells: [number, number][] = [];
      for (let i = -ring; i <= ring; i++) {
        for (let k = -ring; k <= ring; k++) {
          if (Math.max(Math.abs(i), Math.abs(k)) !== ring) continue;
          if (axis === "x" && k !== 0) continue; // wall items: slide along X only
          if (axis === "z" && i !== 0) continue; // wall items: slide along Z only
          cells.push([i, k]);
        }
      }
      cells.sort((a, b) => a[0] ** 2 + a[1] ** 2 - (b[0] ** 2 + b[1] ** 2));

      for (const [i, k] of cells) {
        const position: Vec3 = [
          origin[0] + i * SEARCH_STEP,
          origin[1],
          origin[2] + k * SEARCH_STEP,
        ];
        if (isValidPlacement({ position, rotationY, footprint, placement }, excludeUid)) {
          return { position, rotationY };
        }
      }
    }
  }
  return null;
};
