import * as THREE from "three";
import { FC, Suspense, useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import type { CanvasImage } from "../../catalog/artworks";
import { openingRotationY } from "./frameOpening";
import { useTextureRef } from "./textureRefs";
import type { ArtworkFrameLayout } from "./artworkFrame";

const CANVAS_COLOR = "#efe8da";

interface ArtworkCanvasProps {
  fit: ArtworkFrameLayout;
  /** Preset artwork or uploaded photo; null = blank canvas */
  image: CanvasImage | null;
  /** Slot of the frame, so hovering / clicking the canvas acts on the frame */
  slot: string;
}

/** Photos are sRGB; MeshBasicMaterial handles decoding and output encoding */
const configurePhoto = (texture: THREE.Texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
};

const ArtworkImage: FC<{ url: string }> = ({ url }) => {
  const texture = useTexture(url, configurePhoto);
  // Free GPU memory once no painting in the room shows this artwork
  useTextureRef(url, texture);
  return <meshBasicMaterial map={texture} toneMapped={false} />;
};

/** Canvas plane inside the frame opening, showing the artwork (or a blank canvas) */
const ArtworkCanvas: FC<ArtworkCanvasProps> = ({ fit, image, slot }) => {
  const geometry = useMemo(() => {
    const plane = new THREE.PlaneGeometry(fit.width, fit.height);
    // Image beyond the frame's proportion limits: show its centre part (UVs only — the
    // texture is shared with other paintings and photo frames)
    const [cropU, cropV] = fit.crop;
    if (cropU < 1 || cropV < 1) {
      const uv = plane.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * cropU, 0.5 + (uv.getY(i) - 0.5) * cropV);
      }
    }
    return plane;
  }, [fit]);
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
      {image ? (
        <Suspense fallback={blank}>
          <ArtworkImage url={image.url} />
        </Suspense>
      ) : (
        blank
      )}
    </mesh>
  );
};

export default ArtworkCanvas;
