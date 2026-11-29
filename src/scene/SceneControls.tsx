import * as THREE from "three";
import { FC, useCallback } from "react";
import { OrbitControls, TransformControls } from "@react-three/drei";
import { useSnapshot } from "valtio";
import { interaction, objectRegistry, ROOM_UID } from "../store/interaction";
import { setItemTransform } from "../store/roomSlice";
import { useAppDispatch } from "../store";
import { GRID_STEP, ROTATION_STEP } from "./constants";

const yawEuler = new THREE.Euler(0, 0, 0, "YXZ");

/** Yaw from a quaternion; plain rotation.y breaks past ±90° with XYZ order */
const getYaw = (object: THREE.Object3D) =>
  yawEuler.setFromQuaternion(object.quaternion, "YXZ").y;

const SceneControls: FC = () => {
  const snap = useSnapshot(interaction);
  const dispatch = useAppDispatch();

  const uid = snap.selectedUid !== ROOM_UID ? snap.selectedUid : null;
  // Registry is non-reactive, but selection always happens after the item is mounted
  const object = uid ? objectRegistry.get(uid) : undefined;
  const isTranslate = snap.mode === "translate";

  // Commit to Redux only when the drag ends (no store updates per frame)
  const handleMouseUp = useCallback(() => {
    if (!uid || !object) return;
    const { x, y, z } = object.position;
    dispatch(setItemTransform({ uid, position: [x, y, z], rotationY: getYaw(object) }));
  }, [dispatch, uid, object]);

  return (
    <>
      {object && (
        <TransformControls
          object={object}
          mode={snap.mode}
          showX={isTranslate}
          showY={!isTranslate}
          showZ={isTranslate}
          translationSnap={GRID_STEP}
          rotationSnap={ROTATION_STEP}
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
