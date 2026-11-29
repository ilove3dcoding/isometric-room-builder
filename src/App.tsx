import { Canvas } from "@react-three/fiber";
import { Perf } from "r3f-perf";

import Scene from "./scene/Scene";
import FurnitureGallery from "./ui/FurnitureGallery";
import Inspector from "./ui/Inspector";
import Notice from "./ui/Notice";
import { useShortcuts } from "./ui/useShortcuts";
import { clearSelection } from "./store/interaction";

export default function App() {
  useShortcuts();

  return (
    <>
      <FurnitureGallery />
      <Inspector />
      <Notice />
      <Canvas
        flat // to disable toneMapping
        onPointerMissed={(e) => e.type === "click" && clearSelection()}
      >
        <Perf position="top-left" />
        <Scene />
      </Canvas>
    </>
  );
}
