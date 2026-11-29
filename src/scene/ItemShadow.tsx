import * as THREE from "three";
import { FC, useEffect, useMemo } from "react";
import shadowVertexShader from "../shaders/shadow/vertex.glsl";
import shadowFragmentShader from "../shaders/shadow/fragment.glsl";
import { FLOOR_Y } from "./constants";

const SHADOW_LIFT = 0.005; // avoid z-fighting with the floor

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
  /** Mesh whose XZ footprint defines the shadow (local to the item group) */
  mesh: THREE.Mesh;
}

/** Fake contact shadow. Child of the item group, so it follows move + rotate for free. */
const ItemShadow: FC<ItemShadowProps> = ({ mesh }) => {
  const { geometry, position } = useMemo(() => {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    mesh.updateMatrix();
    const box = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrix);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    return {
      geometry: new THREE.PlaneGeometry(size.x, size.z),
      position: new THREE.Vector3(center.x, FLOOR_Y + SHADOW_LIFT, center.z),
    };
  }, [mesh]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh
      geometry={geometry}
      material={shadowMaterial}
      position={position}
      rotation-x={-Math.PI / 2}
      raycast={noRaycast}
    />
  );
};

export default ItemShadow;
