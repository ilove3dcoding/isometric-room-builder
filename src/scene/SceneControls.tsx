import { FC, useCallback, useEffect, useRef } from "react";
import { OrbitControls, TransformControls } from "@react-three/drei";
import { useSnapshot } from "valtio";
import { interaction, ROOM_UID } from "../store/interaction";
import { setItemTransform, Vec3 } from "../store/roomSlice";
import { useAppDispatch } from "../store";
import { GRID_STEP, ROTATION_STEP } from "./constants";
import { sceneRegistry } from "./placement/registry";
import {
  canRotate,
  getYaw,
  isValidTransform,
  resolveMove,
  wallSlideAxis,
} from "./placement/rules";

interface LastValid {
  position: Vec3;
  rotationY: number;
}

const SceneControls: FC = () => {
  const snap = useSnapshot(interaction);
  const dispatch = useAppDispatch();

  const uid = snap.selectedUid !== ROOM_UID ? snap.selectedUid : null;
  // Registry is non-reactive, but selection always happens after the item is mounted
  const entry = uid ? sceneRegistry.get(uid) : undefined;
  const object = entry?.object;
  const rotatable = entry ? canRotate(entry.placement) : false;
  const mode = rotatable ? snap.mode : "translate";
  const slideAxis =
    entry?.placement === "wall" ? wallSlideAxis(entry.footprint) : null;

  // Last accepted transform of the selected object (drag fallback)
  const lastValid = useRef<LastValid | null>(null);

  const snapshotTransform = useCallback(() => {
    if (!object) return;
    const { x, y, z } = object.position;
    lastValid.current = { position: [x, y, z], rotationY: getYaw(object) };
  }, [object]);

  useEffect(snapshotTransform, [snapshotTransform]);

  // High-frequency: mutate the object directly, no store updates while dragging
  const handleObjectChange = useCallback(() => {
    if (!uid || !object || !lastValid.current) return;
    const last = lastValid.current;

    if (mode === "rotate") {
      const rotationY = getYaw(object);
      if (isValidTransform(uid, { position: last.position, rotationY })) {
        last.rotationY = rotationY;
      } else {
        object.rotation.set(0, last.rotationY, 0);
      }
      return;
    }

    const { x, y, z } = object.position;
    const resolved = resolveMove(uid, [x, y, z], last.position, last.rotationY);
    object.position.set(...resolved);
    last.position = resolved;
  }, [uid, object, mode]);

  // Commit to Redux only when the drag ends
  const handleMouseUp = useCallback(() => {
    if (!uid || !lastValid.current) return;
    const { position, rotationY } = lastValid.current;
    dispatch(setItemTransform({ uid, position, rotationY }));
  }, [dispatch, uid]);

  const isTranslate = mode === "translate";

  return (
    <>
      {object && (
        <TransformControls
          object={object}
          mode={mode}
          showX={isTranslate && slideAxis !== "z"}
          showY={!isTranslate}
          showZ={isTranslate && slideAxis !== "x"}
          translationSnap={GRID_STEP}
          rotationSnap={ROTATION_STEP}
          onMouseDown={snapshotTransform}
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
