import { getFurnitureDef } from "../catalog/catalog";
import {
  createInitialRoomState,
  PartAppearance,
  PlacedItem,
  ROOM_SURFACES,
  RoomState,
} from "./roomSlice";

const STORAGE_KEY = "isometric-room-builder:room";
/** v2: pivot-normalized positions (v1 saves used raw Blender origins and are discarded) */
const VERSION = 2;
const SAVE_DELAY_MS = 300;

interface SavedRoom {
  version: number;
  room: RoomState;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isVec3 = (value: unknown): value is [number, number, number] =>
  Array.isArray(value) && value.length === 3 && value.every(isFiniteNumber);

const sanitizeAppearance = (value: unknown): PartAppearance => {
  if (!isRecord(value)) return {};
  const result: PartAppearance = {};
  if (typeof value.color === "string") result.color = value.color;
  if (isFiniteNumber(value.brightness)) result.brightness = value.brightness;
  return result;
};

const sanitizeParts = (value: unknown): Record<string, PartAppearance> =>
  isRecord(value)
    ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitizeAppearance(v)]))
    : {};

/** Drop malformed items and items whose model is no longer in the catalog */
const sanitizeItem = (value: unknown): PlacedItem | null => {
  if (!isRecord(value)) return null;
  const { uid, defId, position, rotationY, parts, supportUid, options, autoPlace } = value;
  if (typeof uid !== "string" || typeof defId !== "string") return null;
  if (!getFurnitureDef(defId) || !isVec3(position) || !isFiniteNumber(rotationY)) return null;
  return {
    uid,
    defId,
    position,
    rotationY,
    parts: sanitizeParts(parts),
    ...(typeof supportUid === "string" ? { supportUid } : {}),
    ...(isRecord(options)
      ? {
          options: Object.fromEntries(
            Object.entries(options).filter(
              (entry): entry is [string, string] => typeof entry[1] === "string"
            )
          ),
        }
      : {}),
    ...(autoPlace === true ? { autoPlace: true } : {}),
  };
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const sanitizeRoom = (value: unknown): RoomState | undefined => {
  if (!isRecord(value) || !Array.isArray(value.items)) return undefined;
  const defaults = createInitialRoomState();
  const surfaces = isRecord(value.surfaces) ? value.surfaces : {};
  const items = value.items
    .map(sanitizeItem)
    .filter((item): item is PlacedItem => item !== null);
  const uids = new Set(items.map((item) => item.uid));
  return {
    // Surface items whose support is gone would float — drop them
    items: items.filter((item) => !item.supportUid || uids.has(item.supportUid)),
    surfaces: Object.fromEntries(
      ROOM_SURFACES.map((surface) => [
        surface,
        { ...defaults.surfaces[surface], ...sanitizeAppearance(surfaces[surface]) },
      ])
    ) as RoomState["surfaces"],
    // Saves from before the background setting get the default
    background:
      typeof value.background === "string" && HEX_COLOR.test(value.background)
        ? value.background
        : defaults.background,
  };
};

/** Storage can be unavailable (private mode, quota, disabled cookies) — never throw */
export const loadRoom = (): RoomState | undefined => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== VERSION) return undefined;
    return sanitizeRoom(parsed.room);
  } catch {
    return undefined;
  }
};

const saveRoom = (room: RoomState) => {
  try {
    const data: SavedRoom = { version: VERSION, room };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore: persistence is best-effort
  }
};

export const clearSavedRoom = () => {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
};

/** Debounced save whenever the `room` slice reference changes */
export const persistRoom = (store: {
  getState: () => { room: { present: RoomState } };
  subscribe: (listener: () => void) => () => void;
}) => {
  let lastRoom = store.getState().room.present;
  let timer: number | undefined;

  const flush = () => {
    window.clearTimeout(timer);
    timer = undefined;
    saveRoom(store.getState().room.present);
  };

  window.addEventListener("pagehide", () => timer !== undefined && flush());

  return store.subscribe(() => {
    const room = store.getState().room.present;
    if (room === lastRoom) return;
    lastRoom = room;
    window.clearTimeout(timer);
    timer = window.setTimeout(flush, SAVE_DELAY_MS);
  });
};
