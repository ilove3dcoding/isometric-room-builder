import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { BAKE_EXPOSURE } from "./constants";

/**
 * Baked textures exported from Blender: sRGB-encoded, no flipY, repeat on S. Cached by drei.
 * (`colorSpace` exists since three r152.)
 */
export const useBakedTexture = (path: string): THREE.Texture => {
  const texture = useTexture(path);
  if (texture.colorSpace !== THREE.SRGBColorSpace) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
  }
  texture.flipY = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.userData.exposure = BAKE_EXPOSURE[path] ?? 1;
  return texture;
};
