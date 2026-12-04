import * as THREE from "three";
import { FLOOR_Y } from "../constants";
import { ROOM_BOUNDS } from "../placement/footprint";

/**
 * Ground shadow map.
 *
 * Shadows of floor-standing items are not drawn into the scene directly: a flat shadow quad
 * on the floor would be hidden under a rug, a book or anything else lying there. Instead
 * they are rendered from above into a small texture covering the room (see GroundShadowPass),
 * and every baked surface darkens itself by that texture, fading out with its height above
 * the floor. So the rug, items lying on it, the legs and the bottom of the walls all receive
 * the shadow, while table tops and the things standing on them do not.
 */

/** Shadow quads of floor items live on this layer: the main camera never renders them */
export const GROUND_SHADOW_LAYER = 1;

const MARGIN = 0.25;
export const GROUND_SHADOW_BOUNDS = {
  minX: ROOM_BOUNDS.minX - MARGIN,
  minZ: ROOM_BOUNDS.minZ - MARGIN,
  sizeX: ROOM_BOUNDS.maxX - ROOM_BOUNDS.minX + 2 * MARGIN,
  sizeZ: ROOM_BOUNDS.maxZ - ROOM_BOUNDS.minZ + 2 * MARGIN,
};

/** Until the first pass (and in the thumbnail tool): no shadow anywhere */
const emptyShadow = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
emptyShadow.needsUpdate = true;

/** Shared by every baked material (the same uniform objects, not copies) */
export const groundShadowUniforms = {
  uGroundShadow: { value: emptyShadow as THREE.Texture },
  uGroundBounds: {
    value: new THREE.Vector4(
      GROUND_SHADOW_BOUNDS.minX,
      GROUND_SHADOW_BOUNDS.minZ,
      GROUND_SHADOW_BOUNDS.sizeX,
      GROUND_SHADOW_BOUNDS.sizeZ
    ),
  },
  uGroundY: { value: FLOOR_Y },
};

export const resetGroundShadow = () => {
  groundShadowUniforms.uGroundShadow.value = emptyShadow;
};
