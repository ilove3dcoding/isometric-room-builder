import { createSlice, nanoid, PayloadAction } from "@reduxjs/toolkit";
import { getFurnitureDef } from "../catalog/catalog";
import { DEFAULT_BACKGROUND, INTERIOR } from "../catalog/palette";

export type Vec3 = [number, number, number];

/** Per-part overrides; a missing field falls back to the catalog / default value */
export interface PartAppearance {
  color?: string;
  brightness?: number;
}

export interface PlacedItem {
  uid: string;
  defId: string;
  /** Pivot position (see scene/models/layout.ts for the pivot convention) */
  position: Vec3;
  /** Yaw in radians (items rotate only around Y) */
  rotationY: number;
  parts: Record<string, PartAppearance>;
  /** Surface items: uid of the item they stand on */
  supportUid?: string;
  /** Item-specific choices, e.g. { artwork: "KMS1" } for paintings */
  options?: Record<string, string>;
  /** Set on add: the 3D side picks a free spot once the model's layout is known */
  autoPlace?: boolean;
}

export interface TransformUpdate {
  uid: string;
  position: Vec3;
  rotationY: number;
  supportUid?: string;
}

export type RoomSurface = "walls" | "floor";
export const ROOM_SURFACES: readonly RoomSurface[] = ["walls", "floor"];

export const SURFACE_DEFAULTS: Record<RoomSurface, PartAppearance> = {
  walls: { color: INTERIOR.fuchsia },
  floor: { color: INTERIOR.lilac },
};

export interface RoomState {
  items: PlacedItem[];
  surfaces: Record<RoomSurface, PartAppearance>;
  /** Page background behind the room (CSS color) */
  background: string;
}

/** A new room is empty: the gallery opens on the first visit so furniture is one click away */
export const createInitialRoomState = (): RoomState => ({
  items: [],
  surfaces: {
    walls: { ...SURFACE_DEFAULTS.walls },
    floor: { ...SURFACE_DEFAULTS.floor },
  },
  background: DEFAULT_BACKGROUND,
});

const sameVec = (a: Vec3, b: Vec3) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/** Mutates only when something changed, so no-op updates keep the state reference */
const applyTransform = (state: RoomState, update: TransformUpdate) => {
  const item = state.items.find((i) => i.uid === update.uid);
  if (!item) return;
  if (!sameVec(item.position, update.position)) item.position = update.position;
  if (item.rotationY !== update.rotationY) item.rotationY = update.rotationY;
  if (item.supportUid !== update.supportUid) {
    if (update.supportUid) item.supportUid = update.supportUid;
    else delete item.supportUid;
  }
  if (item.autoPlace) delete item.autoPlace;
};

const removeWithDependents = (state: RoomState, uid: string) => {
  // Items standing on a removed support go with it (undo restores both)
  state.items = state.items.filter((i) => i.uid !== uid && i.supportUid !== uid);
};

export const roomSlice = createSlice({
  name: "room",
  initialState: createInitialRoomState,
  reducers: {
    addItem: {
      reducer(state, action: PayloadAction<PlacedItem>) {
        if (!getFurnitureDef(action.payload.defId)) return;
        state.items.push(action.payload);
      },
      prepare(defId: string) {
        return {
          payload: {
            uid: nanoid(),
            defId,
            position: [0, 0, 0] as Vec3,
            rotationY: 0,
            parts: {},
            autoPlace: true,
          },
        };
      },
    },
    /** Result of auto placement — merged into the history entry of the add */
    placeNewItem(state, action: PayloadAction<TransformUpdate>) {
      applyTransform(state, action.payload);
    },
    /** Auto placement failed (no space) — merged, so the add leaves no history trace */
    cancelNewItem(state, action: PayloadAction<string>) {
      removeWithDependents(state, action.payload);
    },
    resetRoom: () => createInitialRoomState(),
    removeItem(state, action: PayloadAction<string>) {
      removeWithDependents(state, action.payload);
    },
    /** One or more transforms as a single history step (e.g. a table with items on it) */
    setTransforms(state, action: PayloadAction<TransformUpdate[]>) {
      action.payload.forEach((update) => applyTransform(state, update));
    },
    setPartAppearance: {
      reducer(state, action: PayloadAction<{ uid: string; part: string } & PartAppearance>) {
        const { uid, part, ...appearance } = action.payload;
        const item = state.items.find((i) => i.uid === uid);
        if (!item) return;
        item.parts[part] = { ...item.parts[part], ...appearance };
      },
      prepare(payload: { uid: string; part: string } & PartAppearance) {
        // Slider drags produce many actions — coalesce them into one history step
        const coalesce =
          payload.brightness !== undefined ? `brightness:${payload.uid}:${payload.part}` : undefined;
        return { payload, meta: { coalesce } };
      },
    },
    setItemOption(state, action: PayloadAction<{ uid: string; key: string; value: string }>) {
      const { uid, key, value } = action.payload;
      const item = state.items.find((i) => i.uid === uid);
      if (!item || item.options?.[key] === value) return;
      item.options = { ...item.options, [key]: value };
    },
    /** A deleted library photo: frames and paintings showing it go back to their default */
    forgetPhoto(state, action: PayloadAction<string>) {
      state.items.forEach((item) => {
        if (!item.options) return;
        const kept = Object.entries(item.options).filter(([, value]) => value !== action.payload);
        if (kept.length === Object.keys(item.options).length) return;
        if (kept.length) item.options = Object.fromEntries(kept);
        else delete item.options;
      });
    },
    setSurfaceAppearance: {
      reducer(state, action: PayloadAction<{ surface: RoomSurface } & PartAppearance>) {
        const { surface, ...appearance } = action.payload;
        state.surfaces[surface] = { ...state.surfaces[surface], ...appearance };
      },
      prepare(payload: { surface: RoomSurface } & PartAppearance) {
        const coalesce =
          payload.brightness !== undefined ? `brightness:room:${payload.surface}` : undefined;
        return { payload, meta: { coalesce } };
      },
    },
    setBackground(state, action: PayloadAction<string>) {
      state.background = action.payload;
    },
  },
});

export const {
  addItem,
  placeNewItem,
  cancelNewItem,
  removeItem,
  resetRoom,
  setTransforms,
  setPartAppearance,
  setItemOption,
  forgetPhoto,
  setSurfaceAppearance,
  setBackground,
} = roomSlice.actions;

export const setItemTransform = (update: TransformUpdate) => setTransforms([update]);

/** Actions folded into the current history step instead of creating a new one */
export const MERGE_INTO_HISTORY: readonly string[] = [placeNewItem.type, cancelNewItem.type];

export default roomSlice.reducer;
