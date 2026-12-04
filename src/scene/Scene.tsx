import { FC, Suspense } from "react";
import { useGLTF, useTexture } from "@react-three/drei";
import { selectItems, useAppSelector } from "../store";
import { catalog, getFurnitureDef } from "../catalog/catalog";
import { FURNITURE_TEXTURE } from "./constants";
import IsoCamera from "./IsoCamera";
import Room from "./Room";
import FurnitureItem from "./FurnitureItem";
import SceneControls from "./SceneControls";
import GroundShadowPass from "./shadows/GroundShadowPass";
import CaptureBridge from "./capture/CaptureBridge";

// Start loading the furniture atlas and every model right away (≈0.9 MB together), behind the
// start-up loader: the first item added from the gallery then appears without a delay
useTexture.preload(FURNITURE_TEXTURE);
catalog.filter((def) => !def.hidden).forEach((def) => useGLTF.preload(def.model));

const Scene: FC = () => {
  const items = useAppSelector(selectItems);

  return (
    <>
      <IsoCamera />
      <GroundShadowPass />
      <Suspense fallback={null}>
        <Room />
      </Suspense>
      {items.map((item) => {
        const def = getFurnitureDef(item.defId);
        if (!def) return null;
        // Own boundary per item: loading a new model must not blank the whole scene
        return (
          <Suspense key={item.uid} fallback={null}>
            <FurnitureItem item={item} def={def} />
          </Suspense>
        );
      })}
      <SceneControls />
      <CaptureBridge />
    </>
  );
};

export default Scene;
