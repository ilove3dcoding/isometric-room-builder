import * as THREE from "three";
import { shaderMaterial } from "@react-three/drei";
import bakedVertexShader from "../../shaders/room/vertex.glsl";
import bakedFragmentShader from "../../shaders/room/fragment.glsl";

/** 1.0 = flat, fully lit surfaces render exactly in the swatch color */
export const DEFAULT_BRIGHTNESS = 1;
export const HOVER_BRIGHTNESS_FACTOR = 1.15;

export interface BakedUniforms {
  [uniform: string]: THREE.IUniform;
  uTexture: THREE.IUniform<THREE.Texture | null>;
  uColor: THREE.IUniform<THREE.Color>;
  uBrightness: THREE.IUniform<number>;
  uExposure: THREE.IUniform<number>;
}

export type BakedMaterial = THREE.ShaderMaterial & { uniforms: BakedUniforms };

/** Baked-AO texture × exposure × tint color × brightness. Uniforms are cloned per instance. */
const BakedMaterialImpl = shaderMaterial(
  { uTexture: null, uColor: new THREE.Color(), uBrightness: DEFAULT_BRIGHTNESS, uExposure: 1 },
  bakedVertexShader,
  bakedFragmentShader
);

export const createBakedMaterial = (texture: THREE.Texture): BakedMaterial => {
  // shaderMaterial() types its uniforms loosely; the shape is guaranteed by the defaults above
  const material = new BakedMaterialImpl() as unknown as BakedMaterial;
  material.uniforms.uTexture.value = texture;
  // Set by useBakedTexture: normalizes the bake so its typical lit value maps to 1
  material.uniforms.uExposure.value = (texture.userData.exposure as number | undefined) ?? 1;
  return material;
};
