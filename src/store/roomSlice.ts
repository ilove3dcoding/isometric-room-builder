import { createSlice, nanoid, PayloadAction } from "@reduxjs/toolkit";
import { getFurnitureDef } from "../catalog/catalog";

export type Vec3 = [number, number, number];

/** Per-part overrides; a missing field falls back to the catalog / default value */
export interface PartAppearance {
  color?: string;
  brightness?: number;
}

export interface PlacedItem {
  uid: string;
  defId: string;
  position: Vec3;
  /** Yaw in radians (items rotate only around Y) */
  rotationY: number;
  parts: Record<string, PartAppearance>;
}

export type RoomSurface = "walls" | "floor";
export const ROOM_SURFACES: readonly RoomSurface[] = ["walls", "floor"];

export interface RoomState {
  items: PlacedItem[];
  surfaces: Record<RoomSurface, PartAppearance>;
}

const initialState: RoomState = {
  items: [
    { uid: "initial-sofa", defId: "sofa", position: [0, 0, 0], rotationY: 0, parts: {} },
  ],
  surfaces: {
    walls: { color: "#ee7cdd" },
    floor: { color: "#eec7fe" },
  },
};

const findItem = (state: RoomState, uid: string) =>
  state.items.find((item) => item.uid === uid);

export const roomSlice = createSlice({
  name: "room",
  initialState,
  reducers: {
    addItem: {
      reducer(state, action: PayloadAction<PlacedItem>) {
        if (!getFurnitureDef(action.payload.defId)) return;
        state.items.push(action.payload);
      },
      prepare(defId: string, position: Vec3 = [0, 0, 0]) {
        return {
          payload: { uid: nanoid(), defId, position, rotationY: 0, parts: {} },
        };
      },
    },
    removeItem(state, action: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.uid !== action.payload);
    },
    setItemTransform(
      state,
      action: PayloadAction<{ uid: string; position: Vec3; rotationY: number }>
    ) {
      const item = findItem(state, action.payload.uid);
      if (!item) return;
      item.position = action.payload.position;
      item.rotationY = action.payload.rotationY;
    },
    setPartAppearance(
      state,
      action: PayloadAction<{ uid: string; part: string } & PartAppearance>
    ) {
      const { uid, part, ...appearance } = action.payload;
      const item = findItem(state, uid);
      if (!item) return;
      item.parts[part] = { ...item.parts[part], ...appearance };
    },
    setSurfaceAppearance(
      state,
      action: PayloadAction<{ surface: RoomSurface } & PartAppearance>
    ) {
      const { surface, ...appearance } = action.payload;
      state.surfaces[surface] = { ...state.surfaces[surface], ...appearance };
    },
  },
});

export const {
  addItem,
  removeItem,
  setItemTransform,
  setPartAppearance,
  setSurfaceAppearance,
} = roomSlice.actions;

export default roomSlice.reducer;
