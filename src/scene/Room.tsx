import * as THREE from "three";
import { FC, useCallback, useLayoutEffect, useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { useCursor, useGLTF } from "@react-three/drei";
import { ROOM_SURFACES } from "../store/roomSlice";
import { selectSurfaces, useAppSelector } from "../store";
import { interaction, ROOM_UID, select } from "../store/interaction";
import { DEFAULT_BRIGHTNESS } from "./materials/bakedMaterial";
import { Appearance, useBakedParts } from "./materials/useBakedParts";
import { bakeExposureOf, useBakedTexture } from "./useBakedTexture";
import { CLICK_TOLERANCE, ROOM_MODEL, ROOM_TEXTURE } from "./constants";
import { ROOM_OBJECT_NAME } from "./capture/roomSnapshot";

const FALLBACK_COLOR = "#ffffff";

const Room: FC = () => {
  const { nodes } = useGLTF(ROOM_MODEL);
  const texture = useBakedTexture(ROOM_TEXTURE);
  const surfaces = useAppSelector(selectSurfaces);

  const appearance = useMemo(() => {
    const result: Record<string, Appearance> = {};
    ROOM_SURFACES.forEach((surface) => {
      result[surface] = {
        color: surfaces[surface].color ?? FALLBACK_COLOR,
        brightness: surfaces[surface].brightness ?? DEFAULT_BRIGHTNESS,
      };
    });
    return result;
  }, [surfaces]);

  const { materials, hovered, onPointerOver, onPointerOut } = useBakedParts(
    texture,
    bakeExposureOf(ROOM_TEXTURE),
    ROOM_SURFACES,
    appearance
  );
  useCursor(hovered);

  useLayoutEffect(() => {
    interaction.partsByUid[ROOM_UID] = [...ROOM_SURFACES];
    return () => {
      delete interaction.partsByUid[ROOM_UID];
    };
  }, []);

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    // Releasing a gizmo drag over the room must not select it
    if (e.delta > CLICK_TOLERANCE) return;
    e.stopPropagation();
    select(ROOM_UID, e.object.name);
  }, []);

  return (
    <group
      name={ROOM_OBJECT_NAME}
      onClick={handleClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      {ROOM_SURFACES.map((surface) => (
        <mesh
          key={surface}
          name={surface}
          geometry={(nodes[surface] as THREE.Mesh).geometry}
          material={materials.get(surface)}
        />
      ))}
    </group>
  );
};

export default Room;
