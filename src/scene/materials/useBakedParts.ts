import * as THREE from "three";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import {
  BakedMaterial,
  createBakedMaterial,
  HOVER_BRIGHTNESS_FACTOR,
} from "./bakedMaterial";

export interface Appearance {
  color: string;
  brightness: number;
}

/**
 * One BakedMaterial per part (mesh name) + hover highlight without React re-renders.
 * Materials are disposed on unmount / when the part list changes.
 * `appearance` should be memoized by the caller.
 */
export const useBakedParts = (
  texture: THREE.Texture,
  partNames: readonly string[],
  appearance: Record<string, Appearance>
) => {
  const partsKey = partNames.join("|");

  const materials = useMemo(() => {
    const map = new Map<string, BakedMaterial>();
    partNames.forEach((name) => {
      if (!map.has(name)) map.set(name, createBakedMaterial(texture));
    });
    return map;
    // partsKey stands in for partNames (array identity is irrelevant)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texture, partsKey]);

  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);

  const appearanceRef = useRef(appearance);
  appearanceRef.current = appearance;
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
    materials.forEach((_, name) => apply(name));
  }, [materials, appearance, apply]);

  const onPointerOver = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      const previous = hoveredRef.current;
      hoveredRef.current = e.object.name;
      if (previous && previous !== e.object.name) apply(previous);
      apply(e.object.name);
      setHovered(true);
    },
    [apply]
  );

  const onPointerOut = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (hoveredRef.current !== e.object.name) return;
      hoveredRef.current = null;
      apply(e.object.name);
      setHovered(false);
    },
    [apply]
  );

  return { materials, hovered, onPointerOver, onPointerOut };
};
