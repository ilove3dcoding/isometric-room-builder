import * as THREE from "three";
import type { ModelLayout } from "../models/layout";
import type { Footprint } from "../placement/footprint";

/** One soft shadow shape on the ground, in the item's pivot space */
export interface ShadowBlob {
  rect: Footprint;
  /** Ellipse instead of a rounded rectangle */
  round: boolean;
  /** Peak opacity */
  opacity: number;
  /** Blur radius outside the rectangle (world units) */
  soft: number;
}

/** Vertices this close to the base (pivot y = 0) touch the ground */
const CONTACT_HEIGHT = 0.02;
/** Grid used to group contact vertices into separate feet / bases */
const CELL = 0.04;
/** Small items (plants, books, lamps) get an elliptical shadow */
const ROUND_BELOW = 0.4;
/** Below this share of the footprint touching the ground the item "stands on legs" */
const LEGGED_BELOW = 0.3;
/** A single base this small and this close to square is treated as round (pots, lamp bases) */
const ROUND_BASE_MAX = 0.45;
const ROUND_BASE_ASPECT = 1.35;
/** Hull / bbox area of a circle is π/4 ≈ 0.785, of a square 1: below this the outline is round */
const ROUND_HULL_RATIO = 0.85;

const area = (r: Footprint) => (r.maxX - r.minX) * (r.maxZ - r.minZ);

const toPivotMatrix = (inner: ModelLayout["inner"]) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(...inner.position),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), inner.rotationY),
    new THREE.Vector3(1, 1, 1)
  );

/** Area of the convex hull of all vertices seen from above (monotone chain) */
const topHullArea = (meshes: readonly THREE.Mesh[], inner: ModelLayout["inner"]) => {
  const toPivot = toPivotMatrix(inner);
  const matrix = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const points: [number, number][] = [];
  meshes.forEach((mesh) => {
    mesh.updateMatrix();
    matrix.multiplyMatrices(toPivot, mesh.matrix);
    const position = mesh.geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      points.push([v.x, v.z]);
    }
  });
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const chain: [number, number][] = [];
    list.forEach((p) => {
      while (chain.length >= 2 && cross(chain[chain.length - 2], chain[chain.length - 1], p) <= 0) chain.pop();
      chain.push(p);
    });
    chain.pop();
    return chain;
  };
  const hull = [...half(points), ...half(points.slice().reverse())];
  let sum = 0;
  hull.forEach((a, i) => {
    const b = hull[(i + 1) % hull.length];
    sum += a[0] * b[1] - b[0] * a[1];
  });
  return Math.abs(sum) / 2;
};

/** Round outline from above (round table top, round rug) with a near-square bbox */
const isRoundOutline = (meshes: readonly THREE.Mesh[], layout: ModelLayout) => {
  const fp = layout.footprint;
  const w = fp.maxX - fp.minX;
  const d = fp.maxZ - fp.minZ;
  if (Math.max(w, d) / Math.max(Math.min(w, d), 1e-4) > ROUND_BASE_ASPECT) return false;
  return topHullArea(meshes, layout.inner) < area(fp) * ROUND_HULL_RATIO;
};
/** Parts touching the ground (feet, legs, solid bases) as XZ rectangles in pivot space */
const findContacts = (meshes: readonly THREE.Mesh[], inner: ModelLayout["inner"]) => {
  const toPivot = toPivotMatrix(inner);
  const matrix = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const cells = new Map<string, Footprint>();

  meshes.forEach((mesh) => {
    mesh.updateMatrix();
    matrix.multiplyMatrices(toPivot, mesh.matrix);
    const position = mesh.geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      if (v.y > CONTACT_HEIGHT) continue;
      const key = `${Math.floor(v.x / CELL)},${Math.floor(v.z / CELL)}`;
      const cell = cells.get(key);
      if (cell) {
        cell.minX = Math.min(cell.minX, v.x);
        cell.maxX = Math.max(cell.maxX, v.x);
        cell.minZ = Math.min(cell.minZ, v.z);
        cell.maxZ = Math.max(cell.maxZ, v.z);
      } else cells.set(key, { minX: v.x, maxX: v.x, minZ: v.z, maxZ: v.z });
    }
  });

  // Flood fill over neighboring cells: each connected group is one contact
  const contacts: Footprint[] = [];
  const seen = new Set<string>();
  cells.forEach((_, start) => {
    if (seen.has(start)) return;
    seen.add(start);
    const stack = [start];
    const group: Footprint = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    while (stack.length) {
      const key = stack.pop()!;
      const c = cells.get(key)!;
      group.minX = Math.min(group.minX, c.minX);
      group.maxX = Math.max(group.maxX, c.maxX);
      group.minZ = Math.min(group.minZ, c.minZ);
      group.maxZ = Math.max(group.maxZ, c.maxZ);
      const [x, z] = key.split(",").map(Number);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const next = `${x + dx},${z + dz}`;
          if (cells.has(next) && !seen.has(next)) {
            seen.add(next);
            stack.push(next);
          }
        }
      }
    }
    contacts.push(group);
  });
  return contacts;
};

/**
 * Fake shadow for a floor / surface item: one soft ambient-occlusion patch under the whole item,
 * lighter when it stands on legs (separate spots per leg read as several shadows).
 * `shadowRect` overrides the ambient patch (e.g. the sofa base without the cushions' overhang).
 */
export const buildShadowBlobs = (
  meshes: readonly THREE.Mesh[],
  layout: ModelLayout,
  shadowRect?: Footprint | null,
  /** Multiplier for the soft patch under the whole item (e.g. lighter under a glass top) */
  ambientScale = 1
): ShadowBlob[] => {
  const contacts = findContacts(meshes, layout.inner);

  // One round-ish base (flower pot, lamp foot): a soft disc under the base only. Leaves or a
  // lamp arm reaching out do not darken the table, and the shadow keeps the base's shape.
  if (contacts.length === 1) {
    const base = contacts[0];
    const w = base.maxX - base.minX;
    const d = base.maxZ - base.minZ;
    const aspect = Math.max(w, d) / Math.max(Math.min(w, d), 1e-4);
    if (Math.max(w, d) < ROUND_BASE_MAX && aspect < ROUND_BASE_ASPECT) {
      const cx = (base.minX + base.maxX) / 2;
      const cz = (base.minZ + base.maxZ) / 2;
      const r = (Math.max(w, d) / 2) * 1.15;
      return [
        {
          rect: { minX: cx - r, maxX: cx + r, minZ: cz - r, maxZ: cz + r },
          round: true,
          opacity: 0.3 * ambientScale,
          soft: Math.max(0.02, r * 0.5),
        },
      ];
    }
  }

  const footprint = shadowRect ?? layout.footprint;
  const width = footprint.maxX - footprint.minX;
  const depth = footprint.maxZ - footprint.minZ;
  const small = Math.max(width, depth) < ROUND_BELOW;
  const round = small || isRoundOutline(meshes, layout);
  const contactArea = contacts.reduce((sum, c) => sum + area(c), 0);
  const legged = contactArea < area(layout.footprint) * LEGGED_BELOW;

  return [
    {
      rect: footprint,
      round,
      opacity: (legged && !small ? 0.32 : 0.45) * ambientScale,
      soft: Math.min(0.12, Math.min(width, depth) * 0.35),
    },
  ];
};

const cache = new WeakMap<ModelLayout, ShadowBlob[]>();

/** Cached per model layout (layouts are cached per GLTF scene) */
export const getShadowBlobs = (
  meshes: readonly THREE.Mesh[],
  layout: ModelLayout,
  shadowRect?: Footprint | null,
  ambientScale = 1
) => {
  let blobs = cache.get(layout);
  if (!blobs) {
    blobs = buildShadowBlobs(meshes, layout, shadowRect, ambientScale);
    cache.set(layout, blobs);
  }
  return blobs;
};

/** All blobs of an item merged into one geometry: one draw call per item */
export const createShadowGeometry = (blobs: readonly ShadowBlob[]) => {
  const positions: number[] = [];
  const local: number[] = [];
  const half: number[] = [];
  const params: number[] = [];
  const index: number[] = [];

  blobs.forEach((blob, i) => {
    const { rect, soft } = blob;
    const cx = (rect.minX + rect.maxX) / 2;
    const cz = (rect.minZ + rect.maxZ) / 2;
    const hx = (rect.maxX - rect.minX) / 2;
    const hz = (rect.maxZ - rect.minZ) / 2;
    // The quad covers the rectangle plus the blur around it
    const ex = hx + soft;
    const ez = hz + soft;
    [
      [-ex, -ez],
      [ex, -ez],
      [ex, ez],
      [-ex, ez],
    ].forEach(([x, z]) => {
      // Later blobs a hair higher: no z-fighting between overlapping spots
      positions.push(cx + x, i * 0.0005, cz + z);
      local.push(x, z);
      half.push(hx, hz);
      params.push(blob.opacity, soft, blob.round ? 1 : 0);
    });
    const o = i * 4;
    index.push(o, o + 2, o + 1, o, o + 3, o + 2);
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aLocal", new THREE.Float32BufferAttribute(local, 2));
  geometry.setAttribute("aHalf", new THREE.Float32BufferAttribute(half, 2));
  geometry.setAttribute("aParams", new THREE.Float32BufferAttribute(params, 3));
  geometry.setIndex(index);
  return geometry;
};
