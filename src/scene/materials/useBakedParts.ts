import * as THREE from "three";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { createPartMaterial, HOVER_BRIGHTNESS_FACTOR, PartMaterialInstance } from "./bakedMaterial";
import type { PartMaterial } from "../../catalog/catalog";

export interface Appearance {
  color: string;
  brightness: number;
}

/** Part key of a hit object: `userData.slot` when set, otherwise the object name */
export const partKeyOf = (object: THREE.Object3D): string =>
  (object.userData.slot as string | undefined) ?? object.name;

/**
 * One material per part (slot) + hover highlight without React re-renders.
 * `materialOf` picks the kind (baked / unlit / glass); it must be stable for a given part list.
 * Materials are disposed on unmount / when the part list changes.
 * `appearance` should be memoized by the caller.
 */
export const useBakedParts = (
  texture: THREE.Texture,
  exposure: number,
  partNames: readonly string[],
  appearance: Record<string, Appearance>,
  materialOf: (part: string) => PartMaterial = () => "baked"
) => {
  const partsKey = partNames.map((name) => `${name}:${materialOf(name)}`).join("|");

  const materials = useMemo(() => {
    const map = new Map<string, PartMaterialInstance>();
    partNames.forEach((name) => {
      if (!map.has(name)) map.set(name, createPartMaterial(materialOf(name), texture, exposure));
    });
    return map;
    // partsKey stands in for partNames (array identity is irrelevant)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texture, exposure, partsKey]);

  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);

  // Latest appearance for event handlers; updated in the layout effect below, not during render
  const appearanceRef = useRef(appearance);
  const hoveredRef = useRef<string | null>(null);
  const [hovered, setHovered] = useState(false);

  const apply = useCallback(
    (name: string) => {
      const material = materials.get(name);
      const value = appearanceRef.current[name];
      if (!material || !value) return;
      material.uniforms.uColor.value.set(value.color);
      material.uniforms.uBrightness.value =
        value.brightness * (hoveredRef.current === name ? HOVER_BRIGHTNESS_FACTOR : 1);
    },
    [materials]
  );

  useLayoutEffect(() => {
    appearanceRef.current = appearance;
    materials.forEach((_, name) => apply(name));
  }, [materials, appearance, apply]);

  const onPointerOver = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      const key = partKeyOf(e.object);
      const previous = hoveredRef.current;
      hoveredRef.current = key;
      if (previous && previous !== key) apply(previous);
      apply(key);
      setHovered(true);
    },
    [apply]
  );

  const onPointerOut = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      const key = partKeyOf(e.object);
      if (hoveredRef.current !== key) return;
      hoveredRef.current = null;
      apply(key);
      setHovered(false);
    },
    [apply]
  );

  return { materials, hovered, onPointerOver, onPointerOut };
};
