import type * as THREE from "three";
import type { CanvasImage } from "../../catalog/artworks";
import { computeFrameOpening, FrameOpening, resizeFrameGeometry } from "./frameOpening";

/** Largest opening a painting may get (keeps it within the wall height range) */
const MAX_OPENING_HEIGHT = 1.2;
/**
 * The frame follows the image only within these proportions (width / height): a panorama
 * would make a thin strip, a very tall photo a narrow slot. Beyond them the image is cropped
 * around its centre. Every preset artwork fits inside (1.2 … 2.11).
 */
const MIN_ASPECT = 1 / 2;
const MAX_ASPECT = 2.2;

export interface ArtworkFrameLayout {
  opening: FrameOpening;
  /** Opening size fitted to the artwork's aspect ratio */
  width: number;
  height: number;
  /** Visible share of the image per axis (< 1 = cropped around the centre) */
  crop: [number, number];
}

/**
 * Fit the artwork into the frame: the opening keeps the model's width as the maximum
 * and grows/shrinks vertically (up to MAX_OPENING_HEIGHT) to match the aspect ratio exactly.
 */
export const fitArtwork = (
  frame: THREE.Mesh,
  image: Pick<CanvasImage, "width" | "height"> | null
): ArtworkFrameLayout => {
  const opening = computeFrameOpening(frame);
  if (!image) return { opening, width: opening.width, height: opening.height, crop: [1, 1] };
  const imageAspect = image.width / image.height;
  const aspect = Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, imageAspect));
  const width = Math.min(opening.width, MAX_OPENING_HEIGHT * aspect);
  // Cover: the frame is relatively taller than the image → crop the sides, and vice versa
  const crop: [number, number] =
    imageAspect > aspect ? [aspect / imageAspect, 1] : [1, imageAspect / aspect];
  return { opening, width, height: width / aspect, crop };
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
