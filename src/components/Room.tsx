import * as THREE from "three";
import { FC, useEffect, useRef } from "react";
import roomVertexShader from "../shaders/room/vertex.glsl";
import roomFragmentShader from "../shaders/room/fragment.glsl";
import { extend, ReactThreeFiber } from "@react-three/fiber";

import { debugObject } from "../helpers";
import { shaderMaterial, useTexture, useGLTF } from "@react-three/drei";

import "./style.css";
import FurnitureMesh from "./common/FurnitureMesh";

const RoomMaterial = shaderMaterial(
  { uTexture: null, uColor: new THREE.Color(), uBrightness: 1.3 },
  roomVertexShader,
  roomFragmentShader
);

// Розширення з новим шейдерним матеріалом
extend({ RoomMaterial });

declare global {
  namespace JSX {
    interface IntrinsicElements {
      roomMaterial: ReactThreeFiber.Object3DNode<
        THREE.ShaderMaterial,
        typeof THREE.ShaderMaterial
      >;
    }
  }
}

const Room: FC = () => {
  const { nodes } = useGLTF("furniture/models/room.glb");
  const walls = nodes.walls as THREE.Mesh;
  const floor = nodes.floor as THREE.Mesh;
  const bakedTexture = useTexture("furniture/textures/room.jpg");
  bakedTexture.flipY = false;
  bakedTexture.wrapS = THREE.RepeatWrapping;

  const wallsMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const floorMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const wallsRef = useRef<THREE.Mesh>(null);
  const floorRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    if (wallsMaterialRef.current) {
      let { uTexture, uColor, uBrightness } = wallsMaterialRef.current.uniforms;
      uTexture.value = bakedTexture;
      uColor.value = new THREE.Color(debugObject.wallColor).toArray();
      uBrightness.value = 1.3;
    }
    if (floorMaterialRef.current) {
      let { uTexture, uColor, uBrightness } = floorMaterialRef.current.uniforms;
      uTexture.value = bakedTexture;
      uColor.value = new THREE.Color(debugObject.floorColor).toArray();
      uBrightness.value = 1.25;
    }
  }, [bakedTexture]);

  return (
    <group>
      <FurnitureMesh
        meshRef={wallsRef}
        geometry={walls.geometry}
        materialRef={wallsMaterialRef}
      />
      <FurnitureMesh
        meshRef={floorRef}
        geometry={floor.geometry}
        materialRef={floorMaterialRef}
      />
    </group>
  );
};

export default Room;
