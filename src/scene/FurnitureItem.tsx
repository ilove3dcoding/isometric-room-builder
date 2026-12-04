import * as THREE from "three";
import { FC, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { useCursor, useGLTF } from "@react-three/drei";
import {
  FurnitureDef,
  slotDefaultColor,
  slotIdsFor,
  slotMaterial,
  slotOfMesh,
} from "../catalog/catalog";
import { artworkImage, resolveArtwork, useArtworkManifest } from "../catalog/artworks";
import { isUploadChoice } from "../store/photoStore";
import { cancelNewItem, PlacedItem, placeNewItem } from "../store/roomSlice";
import { useAppDispatch } from "../store";
import {
  clearSelection,
  interaction,
  select,
  showNotice,
  toggleGizmoMode,
} from "../store/interaction";
import { DEFAULT_BRIGHTNESS } from "./materials/bakedMaterial";
import { Appearance, partKeyOf, useBakedParts } from "./materials/useBakedParts";
import { bakeExposureOf, useBakedTexture } from "./useBakedTexture";
import { CLICK_TOLERANCE, FURNITURE_TEXTURE } from "./constants";
import ItemShadow from "./ItemShadow";
import { glassGeometryOf } from "./materials/glassGeometry";
import { useLampLight } from "./lighting/useLampLight";
import { getShadowBlobs } from "./shadows/contactShadow";
import {
  boxInPivotSpace,
  computeModelLayout,
  getModelLayout,
  meshesBox,
} from "./models/layout";
import WindowGlass from "./decor/WindowGlass";
import ArtworkCanvas from "./decor/ArtworkCanvas";
import PhotoSurface from "./decor/PhotoSurface";
import { usePhotoInfo } from "./decor/usePhotoInfo";
import { fitArtwork, fittedFrameGeometry } from "./decor/artworkFrame";
import { shrinkFootprint } from "./placement/footprint";
import { sceneRegistry } from "./placement/registry";
import { canRotate, findFreeSpot, resolvePlacement, Shape } from "./placement/rules";

/** Lets items touch without being reported as overlapping */
const COLLISION_MARGIN = 0.01;

const isMesh = (object: THREE.Object3D): object is THREE.Mesh =>
  (object as THREE.Mesh).isMesh === true;

const noSpaceMessage = (def: FurnitureDef) => `No free space for ${def.label.toLowerCase()}`;

interface FurnitureItemProps {
  item: PlacedItem;
  def: FurnitureDef;
}

const FurnitureItem: FC<FurnitureItemProps> = ({ item, def }) => {
  const gltf = useGLTF(def.model);
  const texture = useBakedTexture(FURNITURE_TEXTURE);
  const groupRef = useRef<THREE.Group>(null);
  const dispatch = useAppDispatch();

  // GLTF geometry is cached & shared by useGLTF — never dispose it here
  const meshes = useMemo(() => gltf.scene.children.filter(isMesh), [gltf]);
  const slotIds = useMemo(
    () => slotIdsFor(def, meshes.map((mesh) => mesh.name)),
    [def, meshes]
  );
  // Paintings: the frame adapts to the aspect ratio of the artwork or the uploaded photo
  const manifest = useArtworkManifest();
  const artworkFrame = useMemo(
    () => meshes.find((m) => m.name === def.artworkFrame),
    [meshes, def.artworkFrame]
  );
  const artworkChoice = artworkFrame ? item.options?.artwork : undefined;
  const uploadedArtwork = usePhotoInfo(artworkChoice);
  const canvasImage = useMemo(() => {
    if (!artworkFrame) return null;
    if (isUploadChoice(artworkChoice)) return uploadedArtwork;
    const artwork = resolveArtwork(manifest, artworkChoice);
    return artwork ? artworkImage(artwork) : null;
  }, [artworkFrame, artworkChoice, uploadedArtwork, manifest]);
  const artworkFit = useMemo(
    () => (artworkFrame ? fitArtwork(artworkFrame, canvasImage) : null),
    [artworkFrame, canvasImage]
  );
  const fittedGeometry = useMemo(
    () => (artworkFrame && artworkFit ? fittedFrameGeometry(artworkFrame, artworkFit) : null),
    [artworkFrame, artworkFit]
  );
  useEffect(() => () => fittedGeometry?.dispose(), [fittedGeometry]);
  const geometryOf = (mesh: THREE.Mesh) => {
    if (fittedGeometry && mesh === artworkFrame) return fittedGeometry;
    // Glass needs normals, which the exported models do not carry
    if (slotMaterial(def, slotOfMesh(def, mesh.name)) === "glass") return glassGeometryOf(mesh.geometry);
    return mesh.geometry;
  };

  const glassFrame = useMemo(
    () => meshes.find((m) => m.name === def.glassFrame),
    [meshes, def.glassFrame]
  );

  const layout = useMemo(() => {
    if (!fittedGeometry || !artworkFrame) return getModelLayout(gltf.scene, meshes, def.placement);
    // Same pivot (the resize is symmetric), but a different footprint / height
    const resized = artworkFrame.clone();
    resized.geometry = fittedGeometry;
    return computeModelLayout(
      meshes.map((m) => (m === artworkFrame ? resized : m)),
      def.placement
    );
  }, [gltf, meshes, def.placement, fittedGeometry, artworkFrame]);

  const shape = useMemo<Shape>(
    () => ({
      placement: def.placement,
      footprint: shrinkFootprint(layout.footprint, COLLISION_MARGIN),
      minY: layout.minY,
      maxY: layout.maxY,
    }),
    [def.placement, layout]
  );

  // Floor and surface items: soft patch under the item + contact spots under the feet
  const shadowBlobs = useMemo(() => {
    if (def.placement === "wall" || def.placement === "flat") return null;
    const mesh = meshes.find((m) => m.name === def.shadowMesh);
    const b = mesh && boxInPivotSpace(meshesBox([mesh]), layout.inner);
    const rect = b ? { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z } : null;
    // A glass top lets the light through: only the legs and frame shade the floor
    const hasGlass = Object.values(def.slots ?? {}).some((part) => part.material === "glass");
    return getShadowBlobs(meshes, layout, rect, hasGlass ? 0.45 : 1);
  }, [meshes, def, layout]);

  const appearance = useMemo(() => {
    const result: Record<string, Appearance> = {};
    slotIds.forEach((id) => {
      const override = item.parts[id];
      result[id] = {
        color: override?.color ?? slotDefaultColor(def, id),
        brightness: override?.brightness ?? DEFAULT_BRIGHTNESS,
      };
    });
    return result;
  }, [slotIds, item.parts, def]);

  const materialOf = useCallback((slotId: string) => slotMaterial(def, slotId), [def]);
  const { materials, hovered, onPointerOver, onPointerOut } = useBakedParts(
    texture,
    bakeExposureOf(FURNITURE_TEXTURE),
    slotIds,
    appearance,
    materialOf
  );
  useCursor(hovered);
  useLampLight(item.uid, def, appearance, groupRef, !item.autoPlace);

  // Publish object + shape for controls / placement rules, part names for the UI
  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    sceneRegistry.set(item.uid, {
      object: group,
      ...shape,
      isSupport: def.support === true,
      supportUid: item.supportUid,
    });
    interaction.partsByUid[item.uid] = slotIds;
    return () => {
      sceneRegistry.delete(item.uid);
      delete interaction.partsByUid[item.uid];
    };
  }, [item.uid, item.supportUid, slotIds, shape, def.support]);

  // Newly added item: pick the closest free spot to where the model sat in Blender.
  // The group stays hidden until then, so it never flashes inside another item.
  useLayoutEffect(() => {
    if (!item.autoPlace) return;
    // Surface items prefer a table or commode; the floor is the fallback
    const spot =
      (shape.placement === "surface"
        ? findFreeSpot(shape, item.uid, layout.natural, { supportsOnly: true })
        : null) ?? findFreeSpot(shape, item.uid, layout.natural);
    if (spot) {
      dispatch(placeNewItem({ uid: item.uid, ...spot }));
      return;
    }
    // No room for it: refuse instead of overlapping (leaves no history step)
    if (interaction.selectedUid === item.uid) clearSelection();
    dispatch(cancelNewItem(item.uid));
    showNotice(noSpaceMessage(def));
  }, [item.autoPlace, item.uid, shape, layout, def, dispatch]);

  // Keep the item valid: on mount (a saved room from before a rule change, e.g. a commode under
  // a window frame) and when its shape changes (a taller artwork). Merged into the history step.
  const placedShape = useRef<Shape | null>(null);
  useEffect(() => {
    if (placedShape.current === shape || item.autoPlace) return;
    placedShape.current = shape;
    const current = { position: item.position, rotationY: item.rotationY };
    if (resolvePlacement(shape, current, item.uid)) return;
    const spot = findFreeSpot(shape, item.uid, current);
    if (spot) dispatch(placeNewItem({ uid: item.uid, ...spot }));
    else showNotice(`Not enough space for this ${def.label.toLowerCase()}`);
  }, [shape, item.uid, item.position, item.rotationY, item.autoPlace, def.label, dispatch]);

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (e.delta > CLICK_TOLERANCE) return; // end of a gizmo drag
      e.stopPropagation();
      const key = partKeyOf(e.object);
      select(item.uid, slotIds.includes(key) ? key : null);
    },
    [item.uid, slotIds]
  );

  const handleContextMenu = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (interaction.selectedUid !== item.uid || !canRotate(def.placement)) return;
      e.stopPropagation();
      toggleGizmoMode();
    },
    [item.uid, def.placement]
  );

  return (
    <group
      ref={groupRef}
      name={item.uid}
      position={item.position}
      rotation-y={item.rotationY}
      visible={!item.autoPlace}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      {/* Inner transform: raw GLTF space -> normalized pivot space */}
      <group position={layout.inner.position} rotation-y={layout.inner.rotationY}>
        {meshes.map((mesh) => {
          const part = (
            <mesh
              key={mesh.uuid}
              name={mesh.name}
              userData={{ slot: slotOfMesh(def, mesh.name) }}
              geometry={geometryOf(mesh)}
              material={materials.get(slotOfMesh(def, mesh.name))}
              position={mesh.position}
              quaternion={mesh.quaternion}
              scale={mesh.scale}
            />
          );
          return mesh.name === def.photoMesh ? (
            <PhotoSurface
              key={mesh.uuid}
              mesh={mesh}
              slot={slotOfMesh(def, mesh.name)}
              choice={item.options?.photo}
              fallback={part}
            />
          ) : (
            part
          );
        })}
        {glassFrame && <WindowGlass frame={glassFrame} slot={slotOfMesh(def, glassFrame.name)} />}
        {artworkFrame && artworkFit && (
          <ArtworkCanvas
            fit={artworkFit}
            image={canvasImage}
            slot={slotOfMesh(def, artworkFrame.name)}
          />
        )}
      </group>
      {shadowBlobs && (
        <ItemShadow
          blobs={shadowBlobs}
          // Standing on the floor: drawn into the ground shadow map (lands on rugs too)
          ground={def.placement === "floor" || (def.placement === "surface" && !item.supportUid)}
        />
      )}
    </group>
  );
};

export default FurnitureItem;
