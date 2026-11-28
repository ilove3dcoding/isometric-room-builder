import * as THREE from "three";
import { useCursor } from "@react-three/drei";
import { FC, MutableRefObject, RefObject, useState } from "react";
import { useSnapshot } from "valtio";
import FurnitureMesh from "./FurnitureMesh";
import { modes, state } from "../../helpers/controls";

interface FurnitureModelProps {
  refModel: RefObject<THREE.Group>;
  meshArray: THREE.Mesh[];
  meshRefs: MutableRefObject<RefObject<THREE.Mesh>[]>;
  materialRefs: MutableRefObject<RefObject<THREE.ShaderMaterial>[]>;
  refName: string;
}

const FurnitureModel: FC<FurnitureModelProps> = ({
  refModel,
  meshArray,
  meshRefs,
  materialRefs,
  refName,
}) => {
  const [hovered, setHovered] = useState(false);
  const snap = useSnapshot(state);
  useCursor(hovered);

  return (
    <group
      ref={refModel}
      name={refName}
      onClick={(e) => (e.stopPropagation(), (state.current = refName))}
      onPointerMissed={(e) => e.type === "click" && (state.current = null)}
      onContextMenu={(e) =>
        snap.current === refName &&
        (e.stopPropagation(), (state.mode = (snap.mode + 1) % modes.length))
      }
      onPointerOver={(e) => (e.stopPropagation(), setHovered(true))}
      onPointerOut={() => setHovered(false)}
    >
      {meshArray.map((mesh, index) => (
        <FurnitureMesh
          key={index}
          meshRef={meshRefs.current[index]}
          geometry={mesh.geometry}
          materialRef={materialRefs.current[index]}
        />
      ))}
    </group>
  );
};

export default FurnitureModel;
