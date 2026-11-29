import { Canvas } from "@react-three/fiber";
import { Perf } from "r3f-perf";

import Scene from "./scene/Scene";
import FurnitureGallery from "./ui/FurnitureGallery";
import Inspector from "./ui/Inspector";
import Notice from "./ui/Notice";
import Toolbar from "./ui/Toolbar";
import { useSelectionGuard } from "./ui/useSelectionGuard";
import { useShortcuts } from "./ui/useShortcuts";
import { clearSelection } from "./store/interaction";

export default function App() {
  useShortcuts();
  useSelectionGuard();

  return (
    <>
      <FurnitureGallery />
      <Toolbar />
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
