import * as THREE from "three";
import { useTexture } from "@react-three/drei";

// Hook: must be called inside a component rendered under <Canvas>.
export const loadTextureFurniture = () => {
  const bakedTexture = useTexture("furniture/textures/furniture_2.jpg");
  bakedTexture.flipY = false;
  bakedTexture.wrapS = THREE.RepeatWrapping;
  return bakedTexture;
};
