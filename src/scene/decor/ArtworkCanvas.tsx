import * as THREE from "three";
import { FC, Suspense, useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import type { Artwork } from "../../catalog/artworks";
import { openingRotationY } from "./frameOpening";
import type { ArtworkFrameLayout } from "./artworkFrame";

const CANVAS_COLOR = "#efe8da";

interface ArtworkCanvasProps {
  fit: ArtworkFrameLayout;
  artwork: Artwork | null;
  /** Slot of the frame, so hovering / clicking the canvas acts on the frame */
  slot: string;
}

const ArtworkImage: FC<{ artwork: Artwork }> = ({ artwork }) => {
  const texture = useTexture(`${import.meta.env.BASE_URL}${artwork.image}`);
  // Photos are sRGB; MeshBasicMaterial handles decoding and output encoding
  if (texture.colorSpace !== THREE.SRGBColorSpace) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
  }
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
