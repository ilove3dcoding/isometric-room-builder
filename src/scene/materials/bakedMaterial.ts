import * as THREE from "three";
import { shaderMaterial } from "@react-three/drei";
import bakedVertexShader from "../../shaders/room/vertex.glsl";
import bakedFragmentShader from "../../shaders/room/fragment.glsl";
import glassVertexShader from "../../shaders/tableGlass/vertex.glsl";
import glassFragmentShader from "../../shaders/tableGlass/fragment.glsl";
import { groundShadowUniforms } from "../shadows/groundShadow";
import { lampUniforms } from "../lighting/lamps";
import type { PartMaterial } from "../../catalog/catalog";

/** 1.0 = flat, fully lit surfaces render exactly in the swatch color */
export const DEFAULT_BRIGHTNESS = 1;
export const HOVER_BRIGHTNESS_FACTOR = 1.15;

export interface BakedUniforms {
  [uniform: string]: THREE.IUniform;
  uTexture: THREE.IUniform<THREE.Texture | null>;
  uColor: THREE.IUniform<THREE.Color>;
  uBrightness: THREE.IUniform<number>;
  uExposure: THREE.IUniform<number>;
  uUnlit: THREE.IUniform<number>;
}

export type BakedMaterial = THREE.ShaderMaterial & { uniforms: BakedUniforms };

/** Baked-AO texture × exposure × tint color × brightness. Uniforms are cloned per instance. */
const BakedMaterialImpl = shaderMaterial(
  {
    uTexture: null,
    uColor: new THREE.Color(),
    uBrightness: DEFAULT_BRIGHTNESS,
    uExposure: 1,
    uUnlit: 0,
  },
  bakedVertexShader,
  bakedFragmentShader
);

export const createBakedMaterial = (texture: THREE.Texture, exposure = 1): BakedMaterial => {
  // shaderMaterial() types its uniforms loosely; the shape is guaranteed by the defaults above
  const material = new BakedMaterialImpl() as unknown as BakedMaterial;
  material.uniforms.uTexture.value = texture;
  // Normalizes the bake so its typical lit value maps to 1 (see bakeExposureOf)
  material.uniforms.uExposure.value = exposure;
  // Shared objects, not copies: one update reaches every material
  Object.assign(material.uniforms, groundShadowUniforms, lampUniforms);
  return material;
};

/** Uniforms every part material has, so color / brightness / hover work the same for all */
export interface PartUniforms {
  [uniform: string]: THREE.IUniform;
  uColor: THREE.IUniform<THREE.Color>;
  uBrightness: THREE.IUniform<number>;
}

export type PartMaterialInstance = THREE.ShaderMaterial & { uniforms: PartUniforms };

const createGlassMaterial = (): PartMaterialInstance =>
  new THREE.ShaderMaterial({
    vertexShader: glassVertexShader,
    fragmentShader: glassFragmentShader,
    uniforms: {
      uColor: { value: new THREE.Color() },
      uBrightness: { value: DEFAULT_BRIGHTNESS },
    },
    transparent: true,
    depthWrite: false,
  }) as PartMaterialInstance;

/** Material for one part (slot) of a furniture model, by its catalog material kind */
export const createPartMaterial = (
  kind: PartMaterial,
  texture: THREE.Texture,
  exposure: number
): PartMaterialInstance => {
  if (kind === "glass") return createGlassMaterial();
  const material = createBakedMaterial(texture, exposure);
  material.uniforms.uUnlit.value = kind === "unlit" ? 1 : 0;
  // Petals and leaves are open planes: without this they vanish when seen from behind
  if (kind === "thin") material.side = THREE.DoubleSide;
  return material;
};
