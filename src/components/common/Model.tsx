import * as THREE from "three";
import { FC, useEffect, useMemo, useRef, useState } from "react";
import { useGLTF } from "@react-three/drei";
import {
  defaultFurnitureData,
  loadTextureFurniture,
  defaultColor,
} from "../../helpers";
import FurnitureModel from "./FurnitureModel";
import ShadowMesh from "./ShadowMesh";

interface ModelProps {
  modelName: string;
}

// TODO(phase 1): hooks are called after an early return and inside .map() —
// violates Rules of Hooks. Replace with a single FurnitureItem component.
const Model: FC<ModelProps> = ({ modelName }) => {
  const modelProperties = defaultFurnitureData.find(
    (object) => object.name === modelName
  );
  if (!modelProperties) return null;

  const { name, defaultColors, shadowMeshName } = modelProperties;
  const model = useGLTF(`furniture/models/${name}.glb`);
  const [dimensions, setDimensions] = useState<THREE.Vector3 | null>(null);
  const bakedTexture = loadTextureFurniture();

  const { meshArray, shadow } = useMemo(() => {
    const meshes = model.scene.children.filter(
      (child): child is THREE.Mesh => (child as THREE.Mesh).isMesh === true
    );
    const shadowMesh = meshes.find((child) => child.name === shadowMeshName);
    return { meshArray: meshes, shadow: shadowMesh };
  }, [model, shadowMeshName]);

  const modelRef = useRef<THREE.Group>(null);
  const meshRefs = useRef(meshArray.map(() => useRef<THREE.Mesh>(null)));
  const materialRefs = useRef(
    meshArray.map(() => useRef<THREE.ShaderMaterial>(null))
  );

  // Setup material properties
  useEffect(() => {
    materialRefs.current.forEach((ref, index) => {
      if (ref.current) {
        const meshName = meshArray[index].name;
        ref.current.uniforms.uTexture.value = bakedTexture;
        ref.current.uniforms.uColor.value = new THREE.Color(
          defaultColors?.[meshName] ?? defaultColor
        ).toArray();
        ref.current.uniforms.uBrightness.value = 1.0;
      }
    });
  }, [bakedTexture, meshArray, defaultColors]);

  // Compute bounding box dimensions
  useEffect(() => {
    if (modelRef.current && shadow) {
      const box = new THREE.Box3().setFromObject(shadow);
      const size = new THREE.Vector3();
      box.getSize(size);
      setDimensions(size);
    }
  }, [modelRef, shadow]);

  return (
    <>
      <FurnitureModel
        refModel={modelRef}
        meshArray={meshArray}
        meshRefs={meshRefs}
        materialRefs={materialRefs}
        refName={name}
      />
      {dimensions && (
        <ShadowMesh
          name={name}
          objectPosition={modelRef.current!.position}
          dimensions={dimensions}
        />
      )}
    </>
  );
};

export default Model;
