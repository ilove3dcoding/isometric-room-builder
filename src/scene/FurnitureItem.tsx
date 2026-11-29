import * as THREE from "three";
import { FC, useCallback, useLayoutEffect, useMemo, useRef } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { useCursor, useGLTF } from "@react-three/drei";
import { DEFAULT_COLOR, FurnitureDef } from "../catalog/catalog";
import { PlacedItem, removeItem, setItemTransform } from "../store/roomSlice";
import { useAppDispatch } from "../store";
import {
  clearSelection,
  interaction,
  select,
  showNotice,
  toggleGizmoMode,
} from "../store/interaction";
import { DEFAULT_BRIGHTNESS } from "./materials/bakedMaterial";
import { Appearance, useBakedParts } from "./materials/useBakedParts";
import { useBakedTexture } from "./useBakedTexture";
import { FURNITURE_TEXTURE } from "./constants";
import ItemShadow from "./ItemShadow";
import { computeFootprint, shrinkFootprint } from "./placement/footprint";
import { sceneRegistry } from "./placement/registry";
import { canRotate, findFreeSpot } from "./placement/rules";

/** Lets items touch without being reported as overlapping */
const COLLISION_MARGIN = 0.01;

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
  const dispatch = useAppDispatch();

  // GLTF geometry is cached & shared by useGLTF — never dispose it here
  const meshes = useMemo(() => gltf.scene.children.filter(isMesh), [gltf]);
  const partNames = useMemo(() => meshes.map((mesh) => mesh.name), [meshes]);
  const shadowMesh = useMemo(
    () => meshes.find((mesh) => mesh.name === def.shadowMesh),
    [meshes, def.shadowMesh]
  );

  const footprint = useMemo(
    () => shrinkFootprint(computeFootprint(meshes), COLLISION_MARGIN),
    [meshes]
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

  // Publish object + footprint for controls / placement rules, part names for the UI
  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    sceneRegistry.set(item.uid, { object: group, footprint, placement: def.placement });
    interaction.partsByUid[item.uid] = [...new Set(partNames)];
    return () => {
      sceneRegistry.delete(item.uid);
      delete interaction.partsByUid[item.uid];
    };
  }, [item.uid, partNames, footprint, def.placement]);

  // Newly added item: pick the closest free spot now that the footprint is known.
  // The group stays hidden until then, so it never flashes inside another item.
  useLayoutEffect(() => {
    if (!item.autoPlace) return;
    const spot = findFreeSpot(footprint, def.placement, item.uid, item.position);
    if (spot) {
      dispatch(setItemTransform({ uid: item.uid, ...spot }));
      return;
    }
    // Room is full for this footprint: refuse instead of overlapping
    if (interaction.selectedUid === item.uid) clearSelection();
    dispatch(removeItem(item.uid));
    showNotice(`No free space for ${def.label.toLowerCase()}`);
  }, [item.autoPlace, item.uid, item.position, footprint, def.placement, def.label, dispatch]);

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      select(item.uid, e.object.name);
    },
    [item.uid]
  );

  const handleContextMenu = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (interaction.selectedUid !== item.uid || !canRotate(def.placement)) return;
      e.stopPropagation();
      toggleGizmoMode();
    },
    [item.uid, def.placement]
  );

  return (
    <group
      ref={groupRef}
      name={item.uid}
      position={item.position}
      rotation-y={item.rotationY}
      visible={!item.autoPlace}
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
