import * as THREE from "three";

/**
 * UVs for a flat photo quad, so an image of any aspect ratio covers it without stretching
 * (center crop, like CSS object-fit: cover). The quad may be tilted (a frame leaning on its
 * stand): its own plane is used, with "up" taken from world Y.
 */
export const photoGeometry = (
  source: THREE.BufferGeometry,
  imageAspect: number
): THREE.BufferGeometry => {
  const geometry = source.clone();
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const points = Array.from({ length: position.count }, (_, i) =>
    new THREE.Vector3().fromBufferAttribute(position, i)
  );
  const center = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);

  // Plane normal from the first triangle (winding = front side)
  const index = geometry.index;
  const [a, b, c] = index ? [0, 1, 2].map((k) => index.getX(k)) : [0, 1, 2];
  const normal = new THREE.Vector3()
    .subVectors(points[b], points[a])
    .cross(new THREE.Vector3().subVectors(points[c], points[a]))
    .normalize();
  const up = new THREE.Vector3(0, 1, 0).projectOnPlane(normal).normalize();
  const right = new THREE.Vector3().crossVectors(up, normal).normalize();

  const local = points.map((p) => {
    const d = p.clone().sub(center);
    return [d.dot(right), d.dot(up)] as const;
  });
  const width = Math.max(...local.map(([x]) => x)) - Math.min(...local.map(([x]) => x));
  const height = Math.max(...local.map(([, y]) => y)) - Math.min(...local.map(([, y]) => y));
  const quadAspect = width / height;
  // Visible share of the image along each axis
  const su = imageAspect > quadAspect ? quadAspect / imageAspect : 1;
  const sv = imageAspect > quadAspect ? 1 : imageAspect / quadAspect;

  const uv = new Float32Array(points.length * 2);
  local.forEach(([x, y], i) => {
    uv[i * 2] = 0.5 + (x / width) * su;
    uv[i * 2 + 1] = 0.5 + (y / height) * sv;
  });
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
};
