import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { OrthographicCamera } from "@react-three/drei";
import { Perf } from "r3f-perf";
import { useRef, useEffect, useCallback, Suspense } from "react";

import Room from "./components/Room.tsx";
import { FurnitureGallery } from "./components/furniture/index";
import Model from "./components/common/Model.tsx";
import Controls from "./components/common/Controls.tsx";

const FRUSTUM_SIZE = 50;

export default function App() {
  const cameraRef = useRef<THREE.OrthographicCamera>(null);

  const updateCamera = useCallback(() => {
    if (!cameraRef.current) return;

    const aspect = window.innerWidth / window.innerHeight;

    cameraRef.current.left = (-FRUSTUM_SIZE * aspect) / 20;
    cameraRef.current.right = (FRUSTUM_SIZE * aspect) / 20;
    cameraRef.current.top = FRUSTUM_SIZE / 15;
    cameraRef.current.bottom = -FRUSTUM_SIZE / 35;
    cameraRef.current.updateProjectionMatrix();
  }, []);

  useEffect(() => {
    window.addEventListener("resize", updateCamera);
    updateCamera();

    return () => {
      window.removeEventListener("resize", updateCamera);
    };
  }, [updateCamera]);

  return (
    <>
      <FurnitureGallery />
      <Canvas
        flat // to disable toneMapping
      >
        <Suspense fallback={null}>
          <OrthographicCamera
            ref={cameraRef}
            makeDefault
            position={[10, 5, 10]}
            left={(-FRUSTUM_SIZE * (window.innerWidth / window.innerHeight)) / 20}
            right={(FRUSTUM_SIZE * (window.innerWidth / window.innerHeight)) / 20}
            top={FRUSTUM_SIZE / 15}
            bottom={-FRUSTUM_SIZE / 35}
            near={0.1}
            far={1000}
            onUpdate={(self) => self.updateProjectionMatrix()}
          />
          <Perf position="top-left" />
          <Room />
          <Model modelName="sofa" />
        </Suspense>
        <Controls />
      </Canvas>
    </>
  );
}
