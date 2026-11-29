import type * as THREE from "three";
import type { Artwork } from "../../catalog/artworks";
import { computeFrameOpening, FrameOpening, resizeFrameGeometry } from "./frameOpening";

/** Largest opening a painting may get (keeps it within the wall height range) */
const MAX_OPENING_HEIGHT = 1.2;

export interface ArtworkFrameLayout {
  opening: FrameOpening;
  /** Opening size fitted to the artwork's aspect ratio */
  width: number;
  height: number;
}

/**
 * Fit the artwork into the frame: the opening keeps the model's width as the maximum
 * and grows/shrinks vertically (up to MAX_OPENING_HEIGHT) to match the aspect ratio exactly.
 */
export const fitArtwork = (frame: THREE.Mesh, artwork: Artwork | null): ArtworkFrameLayout => {
  const opening = computeFrameOpening(frame);
  if (!artwork) return { opening, width: opening.width, height: opening.height };
  const aspect = artwork.width / artwork.height;
  const width = Math.min(opening.width, MAX_OPENING_HEIGHT * aspect);
  return { opening, width, height: width / aspect };
};

/** Frame geometry resized to the fitted opening (null when the original fits as is) */
export const fittedFrameGeometry = (
  frame: THREE.Mesh,
  fit: ArtworkFrameLayout
): THREE.BufferGeometry | null => {
  const same =
    Math.abs(fit.width - fit.opening.width) < 1e-4 &&
    Math.abs(fit.height - fit.opening.height) < 1e-4;
  return same ? null : resizeFrameGeometry(frame, fit.opening, fit.width, fit.height);
};
