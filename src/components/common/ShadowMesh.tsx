import { FC, useRef, useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { defaultFurnitureData } from "../../helpers";
import shadowVertexShader from "../../shaders/shadow/vertex.glsl";
import shadowFragmentShader from "../../shaders/shadow/fragment.glsl";

interface ShadowMeshProps {
  name: string;
  objectPosition: THREE.Vector3;
  dimensions: THREE.Vector3 | null;
}

const ShadowMesh: FC<ShadowMeshProps> = ({
  name,
  objectPosition,
  dimensions,
}) => {
  const shadowRef = useRef<THREE.Mesh>(null);
  const [position, setPosition] = useState({ x: 0, y: 0, z: 0 });

  const findShadowPosition = () => {
    const shadowData = defaultFurnitureData.find(
      (object) => object.name === name
    );
    if (shadowData && shadowData.shadowPosition) setPosition(shadowData.shadowPosition);
  };

  useEffect(() => {
    if (shadowRef.current && dimensions) {
      shadowRef.current.geometry = new THREE.PlaneGeometry(
        dimensions.x,
        dimensions.z
      );
    }
  }, [dimensions]);

  useEffect(() => {
    findShadowPosition();
  }, [])

  useFrame(() => {
    if (shadowRef.current) {
      shadowRef.current.position.set(
        objectPosition.x + (position.x ?? 0),
        objectPosition.y + position.y ?? 0,
        objectPosition.z + (position.z ?? 0),
      );
    }
  });

  return (
    <mesh
      ref={shadowRef}
      rotation-x={-Math.PI / 2}
      position={[0, -1.5, 0]}
      material={
        new THREE.ShaderMaterial({
          vertexShader: shadowVertexShader,
          fragmentShader: shadowFragmentShader,
          uniforms: {
            uShadowScale: { value: new THREE.Vector2(1.0, 1.0) },
            uShadowColor: { value: new THREE.Color(0x000000) },
          },
          transparent: true,
        })
      }
    >
      <planeGeometry args={[3, 3]} />
    </mesh>
  );
};

export default ShadowMesh;
