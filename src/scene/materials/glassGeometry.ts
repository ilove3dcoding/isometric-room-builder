import type { BufferGeometry } from "three";

/**
 * Models are exported without normals (the baked shader does not need them), but glass
 * does: Fresnel and the darker edges depend on the surface direction. Flat normals keep the
 * top face and the edges of a slab apart. Cached per source geometry, which useGLTF caches
 * for the app lifetime as well, so the result is shared by every instance and never disposed.
 */
const cache = new WeakMap<BufferGeometry, BufferGeometry>();

export const glassGeometryOf = (source: BufferGeometry): BufferGeometry => {
  let geometry = cache.get(source);
  if (!geometry) {
    geometry = source.index ? source.toNonIndexed() : source.clone();
    geometry.computeVertexNormals();
    cache.set(source, geometry);
  }
  return geometry;
};
