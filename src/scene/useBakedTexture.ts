import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { BAKE_EXPOSURE } from "./constants";

/**
 * Baked textures exported from Blender: sRGB-encoded, no flipY, repeat on S.
 * Configured in useTexture's onLoad, which runs before drei uploads the texture to the GPU.
 * The texture object is cached by drei and shared by every user of `path`.
 */
const configureBake = (texture: THREE.Texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
};

export const useBakedTexture = (path: string): THREE.Texture => useTexture(path, configureBake);

/** Exposure that maps the bake's typical lit texel to 1 (see BAKE_EXPOSURE) */
export const bakeExposureOf = (path: string) => BAKE_EXPOSURE[path] ?? 1;
