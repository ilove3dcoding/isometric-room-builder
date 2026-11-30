import * as THREE from "three";
import { FC, Suspense, useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import type { Artwork } from "../../catalog/artworks";
import { openingRotationY } from "./frameOpening";
import { useTextureRef } from "./textureRefs";
import type { ArtworkFrameLayout } from "./artworkFrame";

const CANVAS_COLOR = "#efe8da";

interface ArtworkCanvasProps {
  fit: ArtworkFrameLayout;
  artwork: Artwork | null;
  /** Slot of the frame, so hovering / clicking the canvas acts on the frame */
  slot: string;
}

/** Photos are sRGB; MeshBasicMaterial handles decoding and output encoding */
const configurePhoto = (texture: THREE.Texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
};

const ArtworkImage: FC<{ artwork: Artwork }> = ({ artwork }) => {
  const url = `${import.meta.env.BASE_URL}${artwork.image}`;
  const texture = useTexture(url, configurePhoto);
  // Free GPU memory once no painting in the room shows this artwork
  useTextureRef(url, texture);
  return <meshBasicMaterial map={texture} toneMapped={false} />;
};

/** Canvas plane inside the frame opening, showing the artwork (or a blank canvas) */
const ArtworkCanvas: FC<ArtworkCanvasProps> = ({ fit, artwork, slot }) => {
  const geometry = useMemo(() => new THREE.PlaneGeometry(fit.width, fit.height), [fit]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const blank = <meshBasicMaterial color={CANVAS_COLOR} toneMapped={false} />;

  return (
    <mesh
      name="canvas"
      userData={{ slot }}
      geometry={geometry}
      position={fit.opening.center}
      rotation-y={openingRotationY(fit.opening)}
    >
      {artwork ? (
        <Suspense fallback={blank}>
          <ArtworkImage artwork={artwork} />
        </Suspense>
      ) : (
        blank
      )}
    </mesh>
  );
};

export default ArtworkCanvas;
