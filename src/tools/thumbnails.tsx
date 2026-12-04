/**
 * Dev-only thumbnail stage: renders one catalog model (?id=<defId>) with the same baked
 * material and pivot normalization as the builder, on a transparent background.
 * Driven by scripts/render-thumbnails.mjs — open /thumbnails.html?id=sofa to preview.
 */
import * as THREE from "three";
import { FC, Suspense, useEffect, useLayoutEffect, useMemo } from "react";
import ReactDOM from "react-dom/client";
import { Canvas, useThree } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import {
  catalog,
  FurnitureDef,
  getFurnitureDef,
  slotDefaultColor,
  slotMaterial,
  slotOfMesh,
} from "../catalog/catalog";
import { createPartMaterial, DEFAULT_BRIGHTNESS } from "../scene/materials/bakedMaterial";
import { glassGeometryOf } from "../scene/materials/glassGeometry";
import { computeModelLayout, getModelLayout, meshesBox, boxInPivotSpace } from "../scene/models/layout";
import { bakeExposureOf, useBakedTexture } from "../scene/useBakedTexture";
import WindowGlass from "../scene/decor/WindowGlass";
import ArtworkCanvas from "../scene/decor/ArtworkCanvas";
import { fitArtwork, fittedFrameGeometry } from "../scene/decor/artworkFrame";
import {
  artworkImage,
  resolveArtwork,
  resolvePhotoPreset,
  useArtworkManifest,
} from "../catalog/artworks";
import PhotoSurface from "../scene/decor/PhotoSurface";
import { FURNITURE_TEXTURE } from "../scene/constants";

declare global {
  interface Window {
    __thumbnailIds?: string[];
    __thumbnailReady?: boolean;
    __thumbnailError?: string;
  }
}

/** Same viewing direction as the builder camera (position [10, 5, 10]) */
const VIEW_DIRECTION = new THREE.Vector3(10, 5, 10).normalize();
const MARGIN = 1.12;
/**
 * Wall items are shown at a typical hanging height: window glass picks the shared landscape
 * by world height, so at y ≈ 0 it would show only the field.
 */
const WALL_LIFT = 1.35;

const isMesh = (object: THREE.Object3D): object is THREE.Mesh =>
  (object as THREE.Mesh).isMesh === true;

/**
 * Suspends the surrounding boundary until the artwork image is loaded, so the "ready" signal
 * (an effect in Model, which only runs after the whole subtree commits) never fires on a blank canvas.
 */
const ArtworkPreload: FC<{ url: string }> = ({ url }) => {
  useTexture(url);
  return null;
};

const Model: FC<{ def: FurnitureDef }> = ({ def }) => {
  const gltf = useGLTF(def.model);
  const texture = useBakedTexture(FURNITURE_TEXTURE);
  const camera = useThree((state) => state.camera) as THREE.OrthographicCamera;
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);

  const meshes = useMemo(() => gltf.scene.children.filter(isMesh), [gltf]);
  const glassFrame = meshes.find((m) => m.name === def.glassFrame);
  const artworkFrame = meshes.find((m) => m.name === def.artworkFrame);
  // Paintings show the default (first) artwork, exactly as when added to the room
  const manifest = useArtworkManifest();
  const artwork = artworkFrame ? resolveArtwork(manifest, undefined) : null;
  // Photo frames show their default preset
  const photo = def.photoMesh ? resolvePhotoPreset(manifest, undefined) : null;
  const artworkFit = useMemo(
    () => (artworkFrame ? fitArtwork(artworkFrame, artwork) : null),
    [artworkFrame, artwork]
  );
  // The frame adapts to the artwork's aspect ratio, exactly as in the room
  const fittedGeometry = useMemo(
    () => (artworkFrame && artworkFit ? fittedFrameGeometry(artworkFrame, artworkFit) : null),
    [artworkFrame, artworkFit]
  );
  useEffect(() => () => fittedGeometry?.dispose(), [fittedGeometry]);
  /** Meshes as rendered: the resized frame replaces the original one (for layout and framing) */
  const shownMeshes = useMemo(() => {
    if (!fittedGeometry || !artworkFrame) return meshes;
    const resized = artworkFrame.clone();
    resized.geometry = fittedGeometry;
    return meshes.map((m) => (m === artworkFrame ? resized : m));
  }, [meshes, artworkFrame, fittedGeometry]);
  const layout = useMemo(
    () =>
      shownMeshes === meshes
        ? getModelLayout(gltf.scene, meshes, def.placement)
        : computeModelLayout(shownMeshes, def.placement),
    [gltf, meshes, shownMeshes, def.placement]
  );

  const materials = useMemo(
    () =>
      meshes.map((mesh) => {
        const kind = slotMaterial(def, slotOfMesh(def, mesh.name));
        const material = createPartMaterial(kind, texture, bakeExposureOf(FURNITURE_TEXTURE));
        material.uniforms.uColor.value.set(slotDefaultColor(def, slotOfMesh(def, mesh.name)));
        material.uniforms.uBrightness.value = DEFAULT_BRIGHTNESS;
        return material;
      }),
    [meshes, texture, def]
  );
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);

  const lift = def.placement === "wall" ? WALL_LIFT : 0;

  // Frame the model: fit its projected bounding box into the square viewport
  useLayoutEffect(() => {
    // Stop R3F from resetting the frustum on resize
    Object.assign(camera, { manual: true });
    const box = boxInPivotSpace(meshesBox(shownMeshes), layout.inner);
    box.translate(new THREE.Vector3(0, lift, 0));
    const center = box.getCenter(new THREE.Vector3());
    camera.position.copy(center).addScaledVector(VIEW_DIRECTION, 10);
    camera.lookAt(center);
    camera.updateMatrixWorld();

    const view = camera.matrixWorldInverse;
    const projected = new THREE.Box3();
    for (let i = 0; i < 8; i++) {
      projected.expandByPoint(
        new THREE.Vector3(
          i & 1 ? box.max.x : box.min.x,
          i & 2 ? box.max.y : box.min.y,
          i & 4 ? box.max.z : box.min.z
        ).applyMatrix4(view)
      );
    }
    const half =
      (Math.max(projected.max.x - projected.min.x, projected.max.y - projected.min.y) / 2) *
      MARGIN;
    const aspect = size.width / size.height;
    const cx = (projected.max.x + projected.min.x) / 2;
    const cy = (projected.max.y + projected.min.y) / 2;
    camera.left = cx - half * aspect;
    camera.right = cx + half * aspect;
    camera.top = cy + half;
    camera.bottom = cy - half;
    camera.near = 0.01;
    camera.far = 100;
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, shownMeshes, layout, lift, size, invalidate]);

  // Signal the capture script after the framed scene has been drawn twice
  useEffect(() => {
    let frames = 0;
    let raf = 0;
    const tick = () => {
      if (++frames >= 3) window.__thumbnailReady = true;
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <group position-y={lift}>
      <group position={layout.inner.position} rotation-y={layout.inner.rotationY}>
        {shownMeshes.map((mesh, index) => {
          const part = (
            <mesh
              key={mesh.uuid}
              geometry={
                slotMaterial(def, slotOfMesh(def, mesh.name)) === "glass"
                  ? glassGeometryOf(mesh.geometry)
                  : mesh.geometry
              }
              material={materials[index]}
              position={mesh.position}
              quaternion={mesh.quaternion}
              scale={mesh.scale}
            />
          );
          return mesh.name === def.photoMesh ? (
            <PhotoSurface key={mesh.uuid} mesh={mesh} slot="" choice={undefined} fallback={part} />
          ) : (
            part
          );
        })}
        {glassFrame && <WindowGlass frame={glassFrame} slot="" />}
        {artwork && <ArtworkPreload url={`${import.meta.env.BASE_URL}${artwork.image}`} />}
        {photo && <ArtworkPreload url={`${import.meta.env.BASE_URL}${photo.image}`} />}
        {artworkFit && (
          <ArtworkCanvas fit={artworkFit} image={artwork ? artworkImage(artwork) : null} slot="" />
        )}
      </group>
    </group>
  );
};

const params = new URLSearchParams(window.location.search);
const def = getFurnitureDef(params.get("id") ?? "");
window.__thumbnailIds = catalog.filter((d) => !d.hidden).map((d) => d.id);

const root = ReactDOM.createRoot(document.getElementById("root")!);
if (def) {
  root.render(
    <Canvas
      flat
      orthographic
      gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
    >
      <Suspense fallback={null}>
        <Model def={def} />
      </Suspense>
    </Canvas>
  );
} else if (params.has("id")) {
  window.__thumbnailError = `Unknown id: ${params.get("id")}`;
}
