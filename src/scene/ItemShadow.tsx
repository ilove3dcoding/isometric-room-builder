import * as THREE from "three";
import { FC, useEffect, useMemo } from "react";
import shadowVertexShader from "../shaders/shadow/vertex.glsl";
import shadowFragmentShader from "../shaders/shadow/fragment.glsl";
import type { Footprint } from "./placement/footprint";

const SHADOW_LIFT = 0.005; // above the item base, avoids z-fighting with the floor

/** Shared by every item shadow — created once, lives for the app lifetime */
const shadowMaterial = new THREE.ShaderMaterial({
  vertexShader: shadowVertexShader,
  fragmentShader: shadowFragmentShader,
  uniforms: {
    uShadowScale: { value: new THREE.Vector2(1, 1) },
    uShadowColor: { value: new THREE.Color(0x000000) },
  },
  transparent: true,
  depthWrite: false,
});

const noRaycast = () => null;

interface ItemShadowProps {
  /** Shadow rectangle in the item's pivot space (y = 0 is the item base) */
  rect: Footprint;
}

/** Fake contact shadow. Child of the item group, so it follows move + rotate for free. */
const ItemShadow: FC<ItemShadowProps> = ({ rect }) => {
  const geometry = useMemo(
    () => new THREE.PlaneGeometry(rect.maxX - rect.minX, rect.maxZ - rect.minZ),
    [rect]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh
      geometry={geometry}
      material={shadowMaterial}
      position={[(rect.minX + rect.maxX) / 2, SHADOW_LIFT, (rect.minZ + rect.maxZ) / 2]}
      rotation-x={-Math.PI / 2}
      raycast={noRaycast}
    />
  );
};

export default ItemShadow;
