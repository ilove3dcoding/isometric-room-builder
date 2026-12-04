import { FC, Suspense, useEffect, useRef } from "react";
import { useSnapshot } from "valtio";
import {
  DEFAULT_COLOR,
  getFurnitureDef,
  slotDefaultColor,
  slotLabel,
} from "../../catalog/catalog";
import { BACKGROUNDS } from "../../catalog/palette";
import {
  removeItem,
  RoomSurface,
  setBackground,
  setPartAppearance,
  setTransforms,
  setSurfaceAppearance,
} from "../../store/roomSlice";
import {
  selectBackground,
  selectItemByUid,
  selectItems,
  selectSurfaces,
  useAppDispatch,
  useAppSelector,
} from "../../store";
import {
  clearSelection,
  interaction,
  ROOM_UID,
  select,
  setGizmoMode,
} from "../../store/interaction";
import { DEFAULT_BRIGHTNESS } from "../../scene/materials/bakedMaterial";
import { completeHint, hintView } from "../../store/gizmoHint";
import { useLanguage } from "../language";
import { GIZMO_TEXTS } from "../GizmoHint/texts";
import HintContent from "../GizmoHint/HintContent";
import { isCompactScreen } from "../GizmoHint/layout";
import { canRotate, resolveRotation } from "../../scene/placement/rules";
import { carryChildren, wrapAngle } from "../../scene/placement/attach";
import ColorPalette from "../ColorPalette";
import ArtworkPicker from "../ArtworkPicker";
import BrightnessRange from "../BrightnessRange";
import "./index.scss";

/** Touch screens have no R shortcut */
const coarsePointer = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/** Extra tab of the room inspector: the page background, not a mesh */
const BACKGROUND_PART = "background";

const Inspector: FC = () => {
  const snap = useSnapshot(interaction);
  const hint = useSnapshot(hintView);
  const language = useLanguage();
  const rotateButton = useRef<HTMLButtonElement>(null);

  // Phones: the sheet scrolls, keep the button the rotate hint talks about in view
  useEffect(() => {
    if (hint.step === "rotate") rotateButton.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [hint.step]);
  const dispatch = useAppDispatch();
  const item = useAppSelector(selectItemByUid(snap.selectedUid));
  const surfaces = useAppSelector(selectSurfaces);
  const items = useAppSelector(selectItems);
  const background = useAppSelector(selectBackground);

  const uid = snap.selectedUid;
  if (!uid) return null;

  const isRoom = uid === ROOM_UID;
  const def = item ? getFurnitureDef(item.defId) : undefined;
  if (!isRoom && (!item || !def)) return null;

  const meshParts = snap.partsByUid[uid] ?? [];
  const parts = isRoom ? [...meshParts, BACKGROUND_PART] : meshParts;
  const part = snap.selectedPart ?? parts[0] ?? null;
  const isBackground = isRoom && part === BACKGROUND_PART;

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
      color: override?.color ?? slotDefaultColor(def!, part),
      brightness: override?.brightness ?? DEFAULT_BRIGHTNESS,
    };
  })();

  const setAppearance = (appearance: { color?: string; brightness?: number }) => {
    if (!part) return;
    if (isRoom) dispatch(setSurfaceAppearance({ surface: part as RoomSurface, ...appearance }));
    else dispatch(setPartAppearance({ uid, part, ...appearance }));
  };

  const rotatable = def ? canRotate(def.placement) : false;
  // Cheap (a few hundred SAT tests at worst); re-evaluated whenever the inspector re-renders
  const rotated =
    item && rotatable
      ? resolveRotation(uid, {
          position: item.position,
          rotationY: wrapAngle(item.rotationY + Math.PI / 2),
        })
      : null;

  const rotate90 = () => {
    if (!item || !rotated) return;
    const children = carryChildren(items, uid, item, rotated);
    dispatch(setTransforms([{ uid, ...rotated }, ...children]));
    completeHint("rotate");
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

      {hint.step && !isRoom && isCompactScreen() && (
        <div className="gizmo-hint-banner" role="note">
          <HintContent step={hint.step} />
        </div>
      )}

      {parts.length > 1 && (
        <div className="inspector-parts">
          {parts.map((name) => (
            <button
              type="button"
              key={name}
              className={name === part ? "active" : ""}
              onClick={() => select(uid, name)}
            >
              {def ? slotLabel(def, name) : name}
            </button>
          ))}
        </div>
      )}

      {isBackground ? (
        <ColorPalette
          value={background}
          swatches={BACKGROUNDS}
          onColorSelect={(color) => dispatch(setBackground(color))}
        />
      ) : (
        <>
          <ColorPalette value={current.color} onColorSelect={(color) => setAppearance({ color })} />
          <BrightnessRange
            value={current.brightness}
            onChange={(brightness) => setAppearance({ brightness })}
          />
        </>
      )}

      {def?.artworkFrame && item && (
        <Suspense fallback={null}>
          <ArtworkPicker uid={uid} choice={item.options?.artwork} allowUpload />
        </Suspense>
      )}

      {def?.photoMesh && item && (
        <Suspense fallback={null}>
          <ArtworkPicker
            uid={uid}
            choice={item.options?.photo}
            optionKey="photo"
            title="Photo"
            allowUpload
          />
        </Suspense>
      )}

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
                ref={rotateButton}
                type="button"
                className={
                  snap.mode === "rotate" ? "active" : hint.step === "rotate" ? "hint-pulse" : ""
                }
                onClick={() => setGizmoMode("rotate")}
              >
                Rotate
              </button>
              <button
                type="button"
                onClick={rotate90}
                disabled={!rotated}
                title={rotated ? undefined : "Not enough space to rotate"}
              >
                ⟳ 90°
              </button>
            </>
          )}
          <button type="button" className="danger" onClick={remove}>
            Delete
          </button>
          <p className="inspector-hint" lang={language}>
            {(rotatable && snap.mode === "rotate" ? GIZMO_TEXTS.rotateLine : GIZMO_TEXTS.moveLine)[language]}
            {rotatable && !coarsePointer && <> · {GIZMO_TEXTS.switchKey[language]}</>}
          </p>
        </div>
      )}
    </aside>
  );
};

export default Inspector;
