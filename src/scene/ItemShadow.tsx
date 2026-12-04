import * as THREE from "three";
import { FC, useEffect, useMemo } from "react";
import shadowVertexShader from "../shaders/shadow/vertex.glsl";
import shadowFragmentShader from "../shaders/shadow/fragment.glsl";
import { createShadowGeometry, type ShadowBlob } from "./shadows/contactShadow";
import { GROUND_SHADOW_LAYER } from "./shadows/groundShadow";

const SHADOW_LIFT = 0.005; // above the item base, avoids z-fighting with the floor

const createShadowMaterial = (color: number) =>
  new THREE.ShaderMaterial({
    vertexShader: shadowVertexShader,
    fragmentShader: shadowFragmentShader,
    uniforms: { uShadowColor: { value: new THREE.Color(color) } },
    transparent: true,
    depthWrite: false,
  });

/** Shared by every item shadow — created once, live for the app lifetime */
const sceneShadowMaterial = createShadowMaterial(0x000000);
/** Ground shadow map: darkness accumulates in the red channel (normal blending over black) */
const groundShadowMaterial = createShadowMaterial(0xffffff);

const noRaycast = () => null;

interface ItemShadowProps {
  /** Shadow shapes in the item's pivot space (y = 0 is the item base) */
  blobs: readonly ShadowBlob[];
  /**
   * Floor items: drawn only into the ground shadow map, so the shadow also lands on rugs and
   * other things lying under the item. Surface items: drawn directly on their support.
   */
  ground: boolean;
}

/** Fake contact shadow. Child of the item group, so it follows move + rotate for free. */
const ItemShadow: FC<ItemShadowProps> = ({ blobs, ground }) => {
  const geometry = useMemo(() => createShadowGeometry(blobs), [blobs]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh
      geometry={geometry}
      material={ground ? groundShadowMaterial : sceneShadowMaterial}
      position-y={SHADOW_LIFT}
      raycast={noRaycast}
      layers-mask={ground ? 1 << GROUND_SHADOW_LAYER : 1}
    />
  );
};

export default ItemShadow;
