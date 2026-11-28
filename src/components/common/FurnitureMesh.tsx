import { FC, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import ColorPalette from "./ColorPalette";
import BrightnessRange from "./BrightnessRange";
import useOutsideClick from "../../helpers/useOutsideClick";

interface FurnitureMeshProps {
  meshRef: React.RefObject<THREE.Mesh>;
  geometry: THREE.BufferGeometry;
  materialRef: React.RefObject<THREE.ShaderMaterial>;
}

const FurnitureMesh: FC<FurnitureMeshProps> = ({
  meshRef,
  geometry,
  materialRef,
}) => {
  const [hovered, setHovered] = useState(false);
  const [uiActive, setUiActive] = useState(false);
  const [brightness, setBrightness] = useState(1.25);
  const [paletteVisible, setPaletteVisible] = useState(false);
  const paletteRef = useRef<HTMLDivElement>(null);

  useOutsideClick(paletteRef, () => {
    if (!uiActive) setPaletteVisible(false);
  });

  useFrame(() => {
    if (materialRef.current) {
      materialRef.current.uniforms.uBrightness.value = hovered
        ? brightness * 1.3
        : brightness;
    }
  });

  const handleClickOnMesh = (e: { stopPropagation: () => void }) => {
    if (uiActive) return;
    e.stopPropagation();
    if (meshRef.current) setPaletteVisible(true);
  };

  const handleColorSelect = (color: string) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uColor.value = new THREE.Color(
        color
      ).toArray();
    }
  };

  const handleBrightnessSelect = (value: number) => {
    if (uiActive) return;
    if (materialRef.current) {
      materialRef.current.uniforms.uBrightness.value = value;
    }
  };

  return (
    <>
      {paletteVisible && (
        <Html
          ref={paletteRef}
          onClick={handleClickOnMesh}
          onPointerOver={(e) => (e.stopPropagation(), setUiActive(true))}
          onPointerLeave={(e) => (e.stopPropagation(), setUiActive(false))}
        >
          <div>
            <ColorPalette onColorSelect={handleColorSelect} />
            <BrightnessRange
              brightness={brightness}
              setBrightness={setBrightness}
              onBrightnessChange={handleBrightnessSelect}
            />
          </div>
        </Html>
      )}
      <mesh
        ref={meshRef}
        geometry={geometry}
        onClick={handleClickOnMesh}
        onPointerOver={(e) => (e.stopPropagation(), setHovered(true))}
        onPointerOut={(e) => (e.stopPropagation(), setHovered(false))}
      >
        <roomMaterial ref={materialRef} />
      </mesh>
    </>
  );
};

export default FurnitureMesh;
