import * as THREE from "three";
import { RefObject, useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import type { FurnitureDef } from "../../catalog/catalog";
import type { Appearance } from "../materials/useBakedParts";
import { removeLamp, setLamp } from "./lamps";

const center = new THREE.Vector3();
const color = new THREE.Color();

/**
 * Registers the light of a lamp item (the part with `light` in the catalog) and keeps its
 * position up to date while the item is dragged. Brightness 0 switches the lamp off.
 */
export const useLampLight = (
  uid: string,
  def: FurnitureDef,
  appearance: Record<string, Appearance>,
  groupRef: RefObject<THREE.Group | null>,
  active: boolean
) => {
  const source = useMemo(() => {
    const entry = Object.entries(def.slots ?? {}).find(([, part]) => part.light);
    return entry ? { slotId: entry[0], mesh: entry[1].meshes[0], light: entry[1].light! } : null;
  }, [def]);

  useEffect(() => () => removeLamp(uid), [uid]);

  useFrame(() => {
    if (!source) return;
    const look = appearance[source.slotId];
    const bulb = groupRef.current?.getObjectByName(source.mesh) as THREE.Mesh | undefined;
    if (!active || !look || look.brightness <= 0 || !bulb) {
      removeLamp(uid);
      return;
    }
    const geometry = bulb.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    geometry.boundingBox!.getCenter(center);
    bulb.localToWorld(center);
    color.set(look.color).multiplyScalar(source.light.intensity * look.brightness);
    setLamp(uid, { position: center, color, radius: source.light.radius });
  });
};
