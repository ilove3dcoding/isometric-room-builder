export const ROOM_MODEL = "furniture/models/room.glb";
export const ROOM_TEXTURE = "furniture/textures/room.jpg";
export const FURNITURE_TEXTURE = "furniture/textures/furniture_2.jpg";

/**
 * 1 / linear(most common texel) of each bake, so a fully lit flat surface
 * shows the exact swatch color at brightness 1. Re-measure after re-baking.
 */
export const BAKE_EXPOSURE: Record<string, number> = {
  [FURNITURE_TEXTURE]: 1.62, // mode 206/255
  [ROOM_TEXTURE]: 1.18, // mode 237/255
};

/** Y where floor items stand (floor slab top in room.glb is ≈ 0.162) */
export const FLOOR_Y = 0.165;

/** Vertical range a wall item may occupy */
export const WALL_ITEM_MIN_Y = FLOOR_Y + 0.05;
export const WALL_ITEM_MAX_Y = 2.1;

export const GRID_STEP = 0.05;
export const ROTATION_STEP = Math.PI / 4;

export const FRUSTUM_SIZE = 50;

/** Pointer travel (px) above which a press+release is a drag, not a click */
export const CLICK_TOLERANCE = 4;
