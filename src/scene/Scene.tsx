import { FC, Suspense } from "react";
import { selectItems, useAppSelector } from "../store";
import { getFurnitureDef } from "../catalog/catalog";
import IsoCamera from "./IsoCamera";
import Room from "./Room";
import FurnitureItem from "./FurnitureItem";
import SceneControls from "./SceneControls";
import GroundShadowPass from "./shadows/GroundShadowPass";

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
    </>
  );
};

export default Scene;
