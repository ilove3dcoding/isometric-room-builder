import * as THREE from "three";
import { ComponentRef, FC, useCallback, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { OrbitControls, TransformControls } from "@react-three/drei";
import { useSnapshot } from "valtio";
import { interaction, ROOM_UID } from "../store/interaction";
import { completeHint, gizmoAnchor, hintView } from "../store/gizmoHint";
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
import { AttachedChild, descendantsOf, moveAttached, transformOf } from "./placement/attach";

/** Gizmo "breathing" while the hint explains it: size 1 → 1 + PULSE, a few times per second */
const PULSE = 0.18;
const PULSE_SPEED = 4.5;
const reducedMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
  const controls = useRef<ComponentRef<typeof TransformControls>>(null);
  const pulsing = useRef(false);
  const anchorPoint = useRef(new THREE.Vector3());

  // Hint support, no React state: pulse the handles the hint talks about and publish the
  // item's screen position for the hint card
  useFrame(({ camera, size, clock }) => {
    const step = hintView.step;
    const gizmo = controls.current;
    const pulse = !!gizmo && !reducedMotion && step !== null && (step === "move") === isTranslate && !drag.current;
    if (gizmo && (pulse || pulsing.current)) {
      gizmo.setSize(pulse ? 1 + PULSE * (0.5 - 0.5 * Math.cos(clock.elapsedTime * PULSE_SPEED)) : 1);
      pulsing.current = pulse;
    }

    if (!object || step === null) {
      if (gizmoAnchor.visible) gizmoAnchor.visible = false;
      return;
    }
    const point = anchorPoint.current.setFromMatrixPosition(object.matrixWorld).project(camera);
    const x = Math.round(((point.x + 1) / 2) * size.width);
    const y = Math.round(((1 - point.y) / 2) * size.height);
    if (x !== gizmoAnchor.x || y !== gizmoAnchor.y) Object.assign(gizmoAnchor, { x, y });
    if (!gizmoAnchor.visible) gizmoAnchor.visible = true;
  });

  const handleMouseDown = useCallback(() => {
    if (!uid || !object || !item) return;
    const start: Resolved = { ...transformOf(object), supportUid: item.supportUid };
    // Items standing on this one move rigidly with it
    const children = descendantsOf(items, uid).flatMap((i) => {
      const child = sceneRegistry.get(i.uid);
      return child
        ? [{ uid: i.uid, supportUid: i.supportUid, object: child.object, start: transformOf(child.object) }]
        : [];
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
    state.childUpdates = moveAttached(state.children, state.start, next);
  }, [uid, object, mode, placement]);

  // Commit to Redux once, when the drag ends (one history step incl. carried items)
  const handleMouseUp = useCallback(() => {
    const state = drag.current;
    drag.current = null;
    if (!uid || !state) return;
    const { position, rotationY, supportUid } = state.last;
    const moved =
      rotationY !== state.start.rotationY ||
      position.some((value, i) => value !== state.start.position[i]);
    if (moved) completeHint(mode === "rotate" ? "rotate" : "move");
    dispatch(setTransforms([{ uid, position, rotationY, supportUid }, ...state.childUpdates]));
  }, [dispatch, uid, mode]);

  return (
    <>
      {object && (
        <TransformControls
          ref={controls}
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
