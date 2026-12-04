import { Canvas } from "@react-three/fiber";
import { StatsGl } from "@react-three/drei";

import Scene from "./scene/Scene";
import FurnitureGallery from "./ui/FurnitureGallery";
import Inspector from "./ui/Inspector";
import Notice from "./ui/Notice";
import Toolbar from "./ui/Toolbar";
import Loader from "./ui/Loader";
import Tour from "./ui/Tour";
import GizmoHint from "./ui/GizmoHint";
import { useSelectionGuard } from "./ui/useSelectionGuard";
import { useShortcuts } from "./ui/useShortcuts";
import { useBackground } from "./ui/useBackground";
import { clearSelection } from "./store/interaction";

export default function App() {
  useShortcuts();
  useSelectionGuard();
  useBackground();

  return (
    <>
      <FurnitureGallery />
      <Toolbar />
      <Inspector />
      <Notice />
      <Tour />
      <GizmoHint />
      <Loader />
      <Canvas
        flat // to disable toneMapping
        onPointerMissed={(e) => e.type === "click" && clearSelection()}
      >
        {/* FPS / GPU stats in development only (tree-shaken from the production build) */}
        {import.meta.env.DEV && <StatsGl className="stats-gl" />}
        <Scene />
      </Canvas>
    </>
  );
}
