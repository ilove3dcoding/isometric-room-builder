import * as THREE from "three";

/**
 * Light from lamps in the room. The furniture is lit by a Blender bake, so a lamp cannot be
 * a real three.js light; instead every baked material adds a soft warm pool around each lamp
 * (see shaders/room/fragment.glsl). A handful of uniforms, no extra render pass.
 */
export const MAX_LAMPS = 4;

export interface LampLight {
  /** World position of the bulb */
  position: THREE.Vector3;
  /** Linear color × intensity */
  color: THREE.Color;
  /** Distance where the light fades out (world units) */
  radius: number;
}

/** Shared by every baked material (the same uniform objects, not copies) */
export const lampUniforms = {
  uLamps: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4()) },
  uLampColors: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Color(0, 0, 0)) },
  uLampCount: { value: 0 },
};

const lamps = new Map<string, LampLight>();

const upload = () => {
  let i = 0;
  for (const lamp of lamps.values()) {
    if (i >= MAX_LAMPS) break;
    lampUniforms.uLamps.value[i].set(lamp.position.x, lamp.position.y, lamp.position.z, lamp.radius);
    lampUniforms.uLampColors.value[i].copy(lamp.color);
    i++;
  }
  lampUniforms.uLampCount.value = i;
};

/** Add or update the light of item `uid` (cheap: called every frame while it moves) */
export const setLamp = (uid: string, light: LampLight) => {
  const current = lamps.get(uid);
  if (
    current &&
    current.position.equals(light.position) &&
    current.color.equals(light.color) &&
    current.radius === light.radius
  )
    return;
  lamps.set(uid, {
    position: light.position.clone(),
    color: light.color.clone(),
    radius: light.radius,
  });
  upload();
};

export const removeLamp = (uid: string) => {
  if (lamps.delete(uid)) upload();
};
