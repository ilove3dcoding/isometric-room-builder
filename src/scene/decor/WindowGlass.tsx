import * as THREE from "three";
import { FC, useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import vertexShader from "../../shaders/glass/vertex.glsl";
import fragmentShader from "../../shaders/glass/fragment.glsl";
import { computeFrameOpening, openingRotationY } from "./frameOpening";

/** Shared by every window pane — created once, lives for the app lifetime */
const glassMaterial = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uTime: { value: 0 },
  },
});

interface WindowGlassProps {
  /** Frame mesh from the GLTF (raw space — render inside the item's inner group) */
  frame: THREE.Mesh;
  /** Slot of the frame, so hovering / clicking the pane acts on the frame */
  slot: string;
}

/** Pane with a procedural outdoor view, generated inside the frame opening (the model has no glass mesh) */
const WindowGlass: FC<WindowGlassProps> = ({ frame, slot }) => {
  const opening = useMemo(() => computeFrameOpening(frame), [frame]);
  const geometry = useMemo(
    () => new THREE.PlaneGeometry(opening.width, opening.height),
    [opening]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  // Drifting clouds; every pane writes the same value, so several windows stay in sync
  useFrame(({ clock }) => {
    glassMaterial.uniforms.uTime.value = clock.elapsedTime;
  });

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
