import * as THREE from "three";
import { shaderMaterial } from "@react-three/drei";
import bakedVertexShader from "../../shaders/room/vertex.glsl";
import bakedFragmentShader from "../../shaders/room/fragment.glsl";

export const DEFAULT_BRIGHTNESS = 1.25;
export const HOVER_BRIGHTNESS_FACTOR = 1.3;

export interface BakedUniforms {
  [uniform: string]: THREE.IUniform;
  uTexture: THREE.IUniform<THREE.Texture | null>;
  uColor: THREE.IUniform<THREE.Color>;
  uBrightness: THREE.IUniform<number>;
}

export type BakedMaterial = THREE.ShaderMaterial & { uniforms: BakedUniforms };

/** Baked-AO texture × tint color × brightness. Uniforms are cloned per instance. */
const BakedMaterialImpl = shaderMaterial(
  { uTexture: null, uColor: new THREE.Color(), uBrightness: DEFAULT_BRIGHTNESS },
  bakedVertexShader,
  bakedFragmentShader
);

export const createBakedMaterial = (texture: THREE.Texture): BakedMaterial => {
  const material = new BakedMaterialImpl() as BakedMaterial;
  material.uniforms.uTexture.value = texture;
  return material;
};
