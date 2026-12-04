import * as THREE from "three";
import { FC, ReactElement, Suspense, useEffect, useMemo, useState } from "react";
import { useTexture } from "@react-three/drei";
import { resolvePhotoPreset, useArtworkManifest } from "../../catalog/artworks";
import { isUploadChoice, photoUrl } from "../../store/photoStore";
import { useTextureRef } from "./textureRefs";
import { photoGeometry } from "./photoGeometry";

interface PhotoSurfaceProps {
  /** Photo quad from the GLTF (raw space — render inside the item's inner group) */
  mesh: THREE.Mesh;
  slot: string;
  /** "upload:<id>", an artwork id, "none" — undefined means the default preset */
  choice: string | undefined;
  /** The plain part, shown while loading or without a photo */
  fallback: ReactElement;
}

/** Photos are sRGB; configured before drei uploads the texture */
const configurePhoto = (texture: THREE.Texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
};

const PhotoImage: FC<{ mesh: THREE.Mesh; slot: string; url: string }> = ({ mesh, slot, url }) => {
  const texture = useTexture(url, configurePhoto);
  // Free GPU memory once no frame shows this photo
  useTextureRef(url, texture);
  const image = texture.image as { width: number; height: number };
  const geometry = useMemo(
    () => photoGeometry(mesh.geometry, image.width / image.height),
    [mesh.geometry, image.width, image.height]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  const material = useMemo(
    () => new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
    [texture]
  );
  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh
      name={mesh.name}
      userData={{ slot }}
      geometry={geometry}
      material={material}
      position={mesh.position}
      quaternion={mesh.quaternion}
      scale={mesh.scale}
    />
  );
};

/** Uploaded images come from IndexedDB asynchronously; presets are plain static files */
const usePhotoUrl = (choice: string | undefined): string | null => {
  const manifest = useArtworkManifest();
  const [upload, setUpload] = useState<{ choice: string; url: string | null } | null>(null);

  useEffect(() => {
    if (!isUploadChoice(choice)) return;
    let alive = true;
    photoUrl(choice).then((url) => alive && setUpload({ choice, url }));
    return () => {
      alive = false;
    };
  }, [choice]);

  if (isUploadChoice(choice)) return upload?.choice === choice ? upload.url : null;
  const artwork = resolvePhotoPreset(manifest, choice);
  return artwork ? `${import.meta.env.BASE_URL}${artwork.image}` : null;
};

/** Photo in a photo frame: an uploaded picture or a preset, cropped to fill the frame */
const PhotoSurface: FC<PhotoSurfaceProps> = ({ mesh, slot, choice, fallback }) => {
  const url = usePhotoUrl(choice);
  if (!url) return fallback;
  return (
    <Suspense fallback={fallback}>
      <PhotoImage mesh={mesh} slot={slot} url={url} />
    </Suspense>
  );
};

export default PhotoSurface;
