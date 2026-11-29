import { FC } from "react";
import { useSnapshot } from "valtio";
import { DEFAULT_COLOR, getFurnitureDef } from "../../catalog/catalog";
import {
  removeItem,
  RoomSurface,
  setItemTransform,
  setPartAppearance,
  setSurfaceAppearance,
} from "../../store/roomSlice";
import { selectItemByUid, selectSurfaces, useAppDispatch, useAppSelector } from "../../store";
import {
  clearSelection,
  interaction,
  ROOM_UID,
  select,
  setGizmoMode,
} from "../../store/interaction";
import { DEFAULT_BRIGHTNESS } from "../../scene/materials/bakedMaterial";
import { canRotate, isValidTransform } from "../../scene/placement/rules";
import ColorPalette from "../ColorPalette";
import BrightnessRange from "../BrightnessRange";
import "./index.scss";

const prettify = (name: string) => name.replace(/_/g, " ");

/** Normalize yaw to (-π, π] */
const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

const Inspector: FC = () => {
  const snap = useSnapshot(interaction);
  const dispatch = useAppDispatch();
  const item = useAppSelector(selectItemByUid(snap.selectedUid));
  const surfaces = useAppSelector(selectSurfaces);

  const uid = snap.selectedUid;
  if (!uid) return null;

  const isRoom = uid === ROOM_UID;
  const def = item ? getFurnitureDef(item.defId) : undefined;
  if (!isRoom && (!item || !def)) return null;

  const parts = snap.partsByUid[uid] ?? [];
  const part = snap.selectedPart ?? parts[0] ?? null;

  const current = (() => {
    if (!part) return { color: DEFAULT_COLOR, brightness: DEFAULT_BRIGHTNESS };
    if (isRoom) {
      const surface = surfaces[part as RoomSurface];
      return {
        color: surface?.color ?? DEFAULT_COLOR,
        brightness: surface?.brightness ?? DEFAULT_BRIGHTNESS,
      };
    }
    const override = item!.parts[part];
    return {
      color: override?.color ?? def!.colors?.[part] ?? DEFAULT_COLOR,
      brightness: override?.brightness ?? DEFAULT_BRIGHTNESS,
    };
  })();

  const setAppearance = (appearance: { color?: string; brightness?: number }) => {
    if (!part) return;
    if (isRoom) dispatch(setSurfaceAppearance({ surface: part as RoomSurface, ...appearance }));
    else dispatch(setPartAppearance({ uid, part, ...appearance }));
  };

  const rotatable = def ? canRotate(def.placement) : false;
  const rotated = item
    ? { position: item.position, rotationY: wrapAngle(item.rotationY + Math.PI / 2) }
    : null;
  // Cheap check (a few SAT tests); re-evaluated whenever the inspector re-renders
  const canRotate90 = rotatable && rotated !== null && isValidTransform(uid, rotated);

  const rotate90 = () => {
    if (!rotated || !canRotate90) return;
    dispatch(setItemTransform({ uid, ...rotated }));
  };

  const remove = () => {
    clearSelection();
    dispatch(removeItem(uid));
  };

  return (
    <aside className="inspector">
      <header className="inspector-header">
        <h2>{isRoom ? "Room" : def!.label}</h2>
        <button type="button" className="inspector-close" onClick={clearSelection} aria-label="Close">
          ×
        </button>
      </header>

      {parts.length > 1 && (
        <div className="inspector-parts">
          {parts.map((name) => (
            <button
              type="button"
              key={name}
              className={name === part ? "active" : ""}
              onClick={() => select(uid, name)}
            >
              {prettify(name)}
            </button>
          ))}
        </div>
      )}

      <ColorPalette value={current.color} onColorSelect={(color) => setAppearance({ color })} />
      <BrightnessRange
        value={current.brightness}
        onChange={(brightness) => setAppearance({ brightness })}
      />

      {!isRoom && (
        <div className="inspector-actions">
          {rotatable && (
            <>
              <button
                type="button"
                className={snap.mode === "translate" ? "active" : ""}
                onClick={() => setGizmoMode("translate")}
              >
                Move
              </button>
              <button
                type="button"
                className={snap.mode === "rotate" ? "active" : ""}
                onClick={() => setGizmoMode("rotate")}
              >
                Rotate
              </button>
              <button
                type="button"
                onClick={rotate90}
                disabled={!canRotate90}
                title={canRotate90 ? undefined : "Not enough space to rotate"}
              >
                ⟳ 90°
              </button>
            </>
          )}
          <button type="button" className="danger" onClick={remove}>
            Delete
          </button>
        </div>
      )}
    </aside>
  );
};

export default Inspector;
