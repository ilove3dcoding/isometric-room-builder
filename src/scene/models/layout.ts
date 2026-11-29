import * as THREE from "three";
import type { Placement } from "../../catalog/catalog";
import type { Vec3 } from "../../store/roomSlice";
import { FLOOR_Y } from "../constants";
import type { Footprint } from "../placement/footprint";

/**
 * Runtime pivot normalization.
 *
 * Models come from Blender with inconsistent origins: some are centered, others keep their
 * position inside the room. Instead of rewriting the GLB files, every model gets an inner
 * transform that moves it into a canonical pivot space:
 *
 *  - floor / flat / surface: origin at the bottom-center of the XZ bounding box, y = 0 at the base
 *  - wall: origin at the center of the back face, facing +Z (x-wall models are turned by -90°)
 *
 * Convention for future exports from Blender: apply the same origin and the transform
 * here becomes an identity.
 */
export interface ModelLayout {
  /** Applied to the GLTF meshes (inner group) */
  inner: { position: Vec3; rotationY: number };
  /** XZ footprint in pivot space (not shrunk) */
  footprint: Footprint;
  /** Vertical extent in pivot space */
  minY: number;
  maxY: number;
  /** Transform that reproduces the original placement from Blender (default spot) */
  natural: { position: Vec3; rotationY: number };
}

const box = new THREE.Box3();

const meshesBox = (meshes: readonly THREE.Mesh[]) => {
  const result = new THREE.Box3();
  meshes.forEach((mesh) => {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    mesh.updateMatrix();
    box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrix);
    result.union(box);
  });
  return result;
};

/** Box of `source` expressed in pivot space (after the inner transform) */
export const boxInPivotSpace = (
  source: THREE.Box3,
  inner: ModelLayout["inner"]
): THREE.Box3 => {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(...inner.position),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), inner.rotationY),
    new THREE.Vector3(1, 1, 1)
  );
  return source.clone().applyMatrix4(matrix);
};

const toFootprint = (b: THREE.Box3): Footprint => ({
  minX: b.min.x,
  maxX: b.max.x,
  minZ: b.min.z,
  maxZ: b.max.z,
});

const computeLayout = (meshes: readonly THREE.Mesh[], placement: Placement): ModelLayout => {
  const source = meshesBox(meshes);
  const center = source.getCenter(new THREE.Vector3());
  const size = source.getSize(new THREE.Vector3());

  let pivot: THREE.Vector3;
  let innerRotationY = 0;
  let naturalRotationY = 0;

  if (placement === "wall") {
    // Thinnest horizontal axis is the wall normal; the back face is the one nearer the wall
    const onXWall = size.x < size.z;
    if (onXWall) {
      pivot = new THREE.Vector3(source.min.x, center.y, center.z);
      innerRotationY = -Math.PI / 2; // +X (into the room) -> +Z
      naturalRotationY = Math.PI / 2; // +Z -> +X
    } else {
      pivot = new THREE.Vector3(center.x, center.y, source.min.z);
    }
  } else {
    pivot = new THREE.Vector3(center.x, source.min.y, center.z);
  }

  // inner = R · (v − pivot)  =>  position = −R·pivot
  const innerPosition = pivot
    .clone()
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), innerRotationY)
    .negate();
  const inner = {
    position: innerPosition.toArray() as Vec3,
    rotationY: innerRotationY,
  };
  const pivotBox = boxInPivotSpace(source, inner);

  const naturalY = placement === "floor" || placement === "flat" ? FLOOR_Y : pivot.y;

  return {
    inner,
    footprint: toFootprint(pivotBox),
    minY: pivotBox.min.y,
    maxY: pivotBox.max.y,
    natural: {
      position: [pivot.x, naturalY, pivot.z],
      rotationY: naturalRotationY,
    },
  };
};

/** Uncached variant for per-item geometry (e.g. a frame resized to its artwork) */
export const computeModelLayout = (meshes: readonly THREE.Mesh[], placement: Placement) =>
  computeLayout(meshes, placement);

/** GLTF scenes are cached by useGLTF, so the layout is computed once per model */
const cache = new WeakMap<THREE.Object3D, ModelLayout>();

export const getModelLayout = (
  scene: THREE.Object3D,
  meshes: readonly THREE.Mesh[],
  placement: Placement
): ModelLayout => {
  let layout = cache.get(scene);
  if (!layout) {
    layout = computeLayout(meshes, placement);
    cache.set(scene, layout);
  }
  return layout;
};

export { meshesBox };
