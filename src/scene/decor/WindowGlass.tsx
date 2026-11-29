import * as THREE from "three";
import { FC, useEffect, useMemo } from "react";
import vertexShader from "../../shaders/room/vertex.glsl";
import fragmentShader from "../../shaders/glass/fragment.glsl";
import { computeFrameOpening, openingRotationY } from "./frameOpening";

/** Shared by every window pane — created once, lives for the app lifetime */
const glassMaterial = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uSkyTop: { value: new THREE.Vector3(0.64, 0.83, 0.95) }, // sRGB
    uSkyBottom: { value: new THREE.Vector3(0.9, 0.96, 0.99) },
    uGlint: { value: 1 },
  },
});

interface WindowGlassProps {
  /** Frame mesh from the GLTF (raw space — render inside the item's inner group) */
  frame: THREE.Mesh;
  /** Slot of the frame, so hovering / clicking the pane acts on the frame */
  slot: string;
}

/** Stylized pane generated inside the frame opening (the model has no glass mesh) */
const WindowGlass: FC<WindowGlassProps> = ({ frame, slot }) => {
  const opening = useMemo(() => computeFrameOpening(frame), [frame]);
  const geometry = useMemo(
    () => new THREE.PlaneGeometry(opening.width, opening.height),
    [opening]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh
      name="glass"
      userData={{ slot }}
      geometry={geometry}
      material={glassMaterial}
      position={opening.center}
      rotation-y={openingRotationY(opening)}
    />
  );
};

export default WindowGlass;
