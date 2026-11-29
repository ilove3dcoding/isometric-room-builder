import * as THREE from "three";
import { useTexture } from "@react-three/drei";

/** Baked textures exported from Blender: no flipY, repeat on S. Cached by drei. */
export const useBakedTexture = (path: string): THREE.Texture => {
  const texture = useTexture(path);
  texture.flipY = false;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
};
