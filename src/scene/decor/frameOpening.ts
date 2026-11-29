import * as THREE from "three";

/**
 * Inner opening of a rectangular ring frame (window, picture frame), in raw GLTF space.
 * Frames hang on a wall and face into the room: +X for the side wall, +Z for the back wall.
 */
export interface FrameOpening {
  /** Wall normal axis (the frame's thinnest axis) */
  normal: "x" | "z";
  /** Center of the opening, at mid-depth of the frame */
  center: THREE.Vector3;
  /** Opening size along the wall and vertically */
  width: number;
  height: number;
}

const CLUSTER_EPS = 0.005;

/** Distinct coordinate values (merged within CLUSTER_EPS), ascending */
const clusters = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const result: number[] = [];
  sorted.forEach((v) => {
    if (!result.length || v - result[result.length - 1] > CLUSTER_EPS) result.push(v);
  });
  return result;
};

/**
 * A ring frame has 4 distinct coordinates along each in-plane axis:
 * outer min, inner min, inner max, outer max. Falls back to a 10% inset otherwise.
 */
const innerRange = (values: number[]): [number, number] => {
  const c = clusters(values);
  if (c.length >= 4) return [c[1], c[c.length - 2]];
  const min = c[0];
  const max = c[c.length - 1];
  const inset = (max - min) * 0.1;
  return [min + inset, max - inset];
};

export const computeFrameOpening = (mesh: THREE.Mesh): FrameOpening => {
  mesh.updateMatrix();
  const position = mesh.geometry.getAttribute("position");
  const v = new THREE.Vector3();
  const xs: number[] = [];
  const ys: number[] = [];
  const zs: number[] = [];
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrix);
    xs.push(v.x);
    ys.push(v.y);
    zs.push(v.z);
  }
  const span = (a: number[]) => Math.max(...a) - Math.min(...a);
  const normal = span(xs) < span(zs) ? "x" : "z";
  const along = normal === "x" ? zs : xs;
  const depth = normal === "x" ? xs : zs;

  const [u0, u1] = innerRange(along);
  const [y0, y1] = innerRange(ys);
  const d = (Math.min(...depth) + Math.max(...depth)) / 2;
  const u = (u0 + u1) / 2;
  const y = (y0 + y1) / 2;

  return {
    normal,
    center: normal === "x" ? new THREE.Vector3(d, y, u) : new THREE.Vector3(u, y, d),
    width: u1 - u0,
    height: y1 - y0,
  };
};

/** PlaneGeometry faces +Z; side-wall frames face +X */
export const openingRotationY = (opening: FrameOpening) =>
  opening.normal === "x" ? Math.PI / 2 : 0;

/**
 * Resize a ring frame so its opening becomes width × height while the border keeps
 * its thickness: vertices on each side of the opening center are shifted outwards/inwards.
 * Returns a new geometry (caller disposes it).
 */
export const resizeFrameGeometry = (
  mesh: THREE.Mesh,
  opening: FrameOpening,
  width: number,
  height: number
): THREE.BufferGeometry => {
  const geometry = mesh.geometry.clone();
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const inverse = mesh.matrix.clone().invert();
  const du = (width - opening.width) / 2;
  const dy = (height - opening.height) / 2;
  const v = new THREE.Vector3();

  for (let i = 0; i < position.count; i++) {
    // Work in the frame's placed space, then go back to the mesh's local space
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrix);
    if (opening.normal === "x") v.z += Math.sign(v.z - opening.center.z) * du;
    else v.x += Math.sign(v.x - opening.center.x) * du;
    v.y += Math.sign(v.y - opening.center.y) * dy;
    v.applyMatrix4(inverse);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  position.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
};
