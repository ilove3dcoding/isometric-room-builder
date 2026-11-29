import * as THREE from "three";

/** Axis-aligned rectangle on the floor (XZ) in the item's local space */
export interface Footprint {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type Vec2 = [number, number]; // [x, z]

/** Inner floor area of room.glb (inner wall faces at x/z ≈ -1.55, floor edge at +1.55) */
export const ROOM_BOUNDS: Footprint = { minX: -1.55, maxX: 1.55, minZ: -1.55, maxZ: 1.55 };

const box = new THREE.Box3();

/** Union of mesh bounding boxes projected onto XZ (local to the item group) */
export const computeFootprint = (meshes: readonly THREE.Mesh[]): Footprint => {
  const result = new THREE.Box3();
  meshes.forEach((mesh) => {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    mesh.updateMatrix();
    box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrix);
    result.union(box);
  });
  return { minX: result.min.x, maxX: result.max.x, minZ: result.min.z, maxZ: result.max.z };
};

export const shrinkFootprint = (fp: Footprint, margin: number): Footprint => ({
  minX: fp.minX + margin,
  maxX: fp.maxX - margin,
  minZ: fp.minZ + margin,
  maxZ: fp.maxZ - margin,
});

/**
 * Footprint corners in world XZ after Object3D-style yaw + translation.
 * three.js Y rotation: x' = x·cos + z·sin, z' = −x·sin + z·cos
 */
export const worldCorners = (
  fp: Footprint,
  position: readonly [number, number, number],
  rotationY: number
): Vec2[] => {
  const cos = Math.cos(rotationY);
  const sin = Math.sin(rotationY);
  const local: Vec2[] = [
    [fp.minX, fp.minZ],
    [fp.maxX, fp.minZ],
    [fp.maxX, fp.maxZ],
    [fp.minX, fp.maxZ],
  ];
  return local.map(([x, z]) => [
    x * cos + z * sin + position[0],
    -x * sin + z * cos + position[2],
  ]);
};

const EPS = 1e-4;

export const isInsideBounds = (corners: readonly Vec2[], bounds: Footprint = ROOM_BOUNDS) =>
  corners.every(
    ([x, z]) =>
      x >= bounds.minX - EPS &&
      x <= bounds.maxX + EPS &&
      z >= bounds.minZ - EPS &&
      z <= bounds.maxZ + EPS
  );

const project = (corners: readonly Vec2[], axis: Vec2) => {
  let min = Infinity;
  let max = -Infinity;
  corners.forEach(([x, z]) => {
    const d = x * axis[0] + z * axis[1];
    if (d < min) min = d;
    if (d > max) max = d;
  });
  return [min, max] as const;
};

const edgeNormals = (corners: readonly Vec2[]): Vec2[] => {
  const [a, b, c] = corners;
  // Rectangle: two unique edge directions are enough
  return [
    [-(b[1] - a[1]), b[0] - a[0]],
    [-(c[1] - b[1]), c[0] - b[0]],
  ];
};

/** Separating Axis Theorem for two convex quads. Touching edges do not count as overlap. */
export const rectsOverlap = (a: readonly Vec2[], b: readonly Vec2[]) => {
  const axes = [...edgeNormals(a), ...edgeNormals(b)];
  return axes.every((axis) => {
    const [minA, maxA] = project(a, axis);
    const [minB, maxB] = project(b, axis);
    return Math.min(maxA, maxB) - Math.max(minA, minB) > EPS;
  });
};
