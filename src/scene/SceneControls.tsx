import { FC, useCallback, useRef } from "react";
import { OrbitControls, TransformControls } from "@react-three/drei";
import { useSnapshot } from "valtio";
import { interaction, ROOM_UID } from "../store/interaction";
import { setTransforms, TransformUpdate } from "../store/roomSlice";
import { selectItems, useAppDispatch, useAppSelector } from "../store";
import { GRID_STEP, ROTATION_STEP } from "./constants";
import { sceneRegistry } from "./placement/registry";
import {
  canRotate,
  getYaw,
  Resolved,
  resolveMove,
  resolvePlacement,
  resolveWallMove,
  wallSlideAxis,
} from "./placement/rules";
import { AttachedChild, moveAttached, transformOf } from "./placement/attach";

interface DragState {
  start: Resolved;
  last: Resolved;
  children: AttachedChild[];
  childUpdates: TransformUpdate[];
}

const SceneControls: FC = () => {
  const snap = useSnapshot(interaction);
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectItems);

  const uid = snap.selectedUid !== ROOM_UID ? snap.selectedUid : null;
  const item = uid ? items.find((i) => i.uid === uid) : undefined;
  // Registry is non-reactive, but selection always happens after the item is mounted
  const entry = uid ? sceneRegistry.get(uid) : undefined;
  const object = entry?.object;
  const placement = entry?.placement;
  const mode = placement && canRotate(placement) ? snap.mode : "translate";
  const isTranslate = mode === "translate";
  const slideAxis = placement === "wall" && item ? wallSlideAxis(item.rotationY) : null;

  const drag = useRef<DragState | null>(null);

  const handleMouseDown = useCallback(() => {
    if (!uid || !object || !item) return;
    const start: Resolved = { ...transformOf(object), supportUid: item.supportUid };
    // Items standing on this one move rigidly with it
    const children = items
      .filter((i) => i.supportUid === uid)
      .flatMap((i) => {
        const child = sceneRegistry.get(i.uid);
        return child ? [{ uid: i.uid, object: child.object, start: transformOf(child.object) }] : [];
      });
    drag.current = { start, last: start, children, childUpdates: [] };
  }, [uid, object, item, items]);

  // High-frequency: mutate objects directly, no store updates while dragging
  const handleObjectChange = useCallback(() => {
    const state = drag.current;
    if (!uid || !object || !state) return;
    const shape = sceneRegistry.get(uid);
    if (!shape) return;

    let next: Resolved = state.last;
    if (mode === "rotate") {
      const rotated = resolvePlacement(
        shape,
        { position: state.last.position, rotationY: getYaw(object) },
        uid
      );
      if (rotated) next = rotated;
    } else {
      const { x, y, z } = object.position;
      next =
        placement === "wall"
          ? resolveWallMove(uid, [x, y, z], state.start, state.last)
          : resolveMove(uid, [x, y, z], state.last);
    }

    object.position.set(...next.position);
    object.rotation.set(0, next.rotationY, 0);
    state.last = next;
    state.childUpdates = moveAttached(state.children, state.start, next).map((c) => ({
      ...c,
      supportUid: uid,
    }));
  }, [uid, object, mode, placement]);

  // Commit to Redux once, when the drag ends (one history step incl. carried items)
  const handleMouseUp = useCallback(() => {
    const state = drag.current;
    drag.current = null;
    if (!uid || !state) return;
    const { position, rotationY, supportUid } = state.last;
    dispatch(setTransforms([{ uid, position, rotationY, supportUid }, ...state.childUpdates]));
  }, [dispatch, uid]);

  return (
    <>
      {object && (
        <TransformControls
          object={object}
          mode={mode}
          showX={isTranslate ? slideAxis !== "z" : false}
          showY={isTranslate ? placement === "wall" : true}
          showZ={isTranslate ? slideAxis !== "x" : false}
          translationSnap={GRID_STEP}
          rotationSnap={ROTATION_STEP}
          onMouseDown={handleMouseDown}
          onObjectChange={handleObjectChange}
          onMouseUp={handleMouseUp}
        />
      )}
      {/* makeDefault: TransformControls auto-disables orbit while dragging */}
      <OrbitControls
        makeDefault
        enablePan={false}
        minPolarAngle={0.35}
        maxPolarAngle={1.35}
        minAzimuthAngle={0.1}
        maxAzimuthAngle={Math.PI / 2 - 0.1}
        minZoom={0.6}
        maxZoom={3}
      />
    </>
  );
};

export default SceneControls;
