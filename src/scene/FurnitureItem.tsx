import * as THREE from "three";
import { FC, useCallback, useLayoutEffect, useMemo, useRef } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { useCursor, useGLTF } from "@react-three/drei";
import { DEFAULT_COLOR, FurnitureDef } from "../catalog/catalog";
import type { PlacedItem } from "../store/roomSlice";
import {
  interaction,
  objectRegistry,
  select,
  toggleGizmoMode,
} from "../store/interaction";
import { DEFAULT_BRIGHTNESS } from "./materials/bakedMaterial";
import { Appearance, useBakedParts } from "./materials/useBakedParts";
import { useBakedTexture } from "./useBakedTexture";
import { FURNITURE_TEXTURE } from "./constants";
import ItemShadow from "./ItemShadow";

const isMesh = (object: THREE.Object3D): object is THREE.Mesh =>
  (object as THREE.Mesh).isMesh === true;

interface FurnitureItemProps {
  item: PlacedItem;
  def: FurnitureDef;
}

const FurnitureItem: FC<FurnitureItemProps> = ({ item, def }) => {
  const gltf = useGLTF(def.model);
  const texture = useBakedTexture(FURNITURE_TEXTURE);
  const groupRef = useRef<THREE.Group>(null);

  // GLTF geometry is cached & shared by useGLTF — never dispose it here
  const meshes = useMemo(() => gltf.scene.children.filter(isMesh), [gltf]);
  const partNames = useMemo(() => meshes.map((mesh) => mesh.name), [meshes]);
  const shadowMesh = useMemo(
    () => meshes.find((mesh) => mesh.name === def.shadowMesh),
    [meshes, def.shadowMesh]
  );

  const appearance = useMemo(() => {
    const result: Record<string, Appearance> = {};
    partNames.forEach((name) => {
      const override = item.parts[name];
      result[name] = {
        color: override?.color ?? def.colors?.[name] ?? DEFAULT_COLOR,
        brightness: override?.brightness ?? DEFAULT_BRIGHTNESS,
      };
    });
    return result;
  }, [partNames, item.parts, def.colors]);

  const { materials, hovered, onPointerOver, onPointerOut } = useBakedParts(
    texture,
    partNames,
    appearance
  );
  useCursor(hovered);

  // Publish object + part names for TransformControls / UI
  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    objectRegistry.set(item.uid, group);
    interaction.partsByUid[item.uid] = [...new Set(partNames)];
    return () => {
      objectRegistry.delete(item.uid);
      delete interaction.partsByUid[item.uid];
    };
  }, [item.uid, partNames]);

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      select(item.uid, e.object.name);
    },
    [item.uid]
  );

  const handleContextMenu = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (interaction.selectedUid !== item.uid) return;
      e.stopPropagation();
      toggleGizmoMode();
    },
    [item.uid]
  );

  return (
    <group
      ref={groupRef}
      name={item.uid}
      position={item.position}
      rotation-y={item.rotationY}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      {meshes.map((mesh) => (
        <mesh
          key={mesh.uuid}
          name={mesh.name}
          geometry={mesh.geometry}
          material={materials.get(mesh.name)}
          position={mesh.position}
          quaternion={mesh.quaternion}
          scale={mesh.scale}
        />
      ))}
      {shadowMesh && <ItemShadow mesh={shadowMesh} />}
    </group>
  );
};

export default FurnitureItem;
