import { suspend } from "suspend-react";

/**
 * Public-domain paintings by Ukrainian artists from Wikimedia Commons.
 * Images + manifest are downloaded by `npm run artworks` (scripts/fetch-artworks.mjs)
 * into static/artworks/. Without them the painting shows a blank canvas.
 */
export interface Artwork {
  id: string;
  title: string;
  artist: string;
  period: string;
  /** Original image size — only the aspect ratio is used */
  width: number;
  height: number;
  /** Paths relative to the public dir */
  image: string;
  thumb: string;
  /** Rights statement URL (Public Domain Mark unless the source gives another) */
  rights: string;
  /** Source page of the image (Commons file page) */
  url: string;
}

export interface ArtworkManifest {
  source: string;
  items: Artwork[];
}

/** Picture on a painting's canvas: a preset artwork or an uploaded photo */
export interface CanvasImage {
  url: string;
  /** Pixel size — only the aspect ratio is used (the frame adapts to it) */
  width: number;
  height: number;
}

export const artworkImage = (artwork: Artwork): CanvasImage => ({
  url: `${import.meta.env.BASE_URL}${artwork.image}`,
  width: artwork.width,
  height: artwork.height,
});

/** Stored in PlacedItem.options.artwork to show an empty canvas */
export const NO_ARTWORK = "none";

const EMPTY: ArtworkManifest = { source: "", items: [] };

const loadManifest = async (): Promise<ArtworkManifest> => {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}artworks/manifest.json`);
    if (!response.ok) return EMPTY;
    const data = (await response.json()) as ArtworkManifest;
    return Array.isArray(data.items) ? data : EMPTY;
  } catch {
    return EMPTY;
  }
};

/** Suspends until the manifest is loaded (once per app); missing manifest → no artworks */
export const useArtworkManifest = (): ArtworkManifest =>
  suspend(loadManifest, ["artwork-manifest"]);

/** Artwork chosen for an item: explicit choice, or the first one by default */
export const resolveArtwork = (
  manifest: ArtworkManifest,
  choice: string | undefined
): Artwork | null => {
  if (choice === NO_ARTWORK) return null;
  return manifest.items.find((a) => a.id === choice) ?? manifest.items[0] ?? null;
};

/** New photo frames start with a picture that suits a small portrait frame */
const DEFAULT_PHOTO_ID = "Serhii_Vasylkivsky_-_Sunset_over_the_Lake_df442a";

/** Preset shown in a photo frame (same images as paintings) */
export const resolvePhotoPreset = (
  manifest: ArtworkManifest,
  choice: string | undefined
): Artwork | null =>
  choice === undefined
    ? (manifest.items.find((a) => a.id === DEFAULT_PHOTO_ID) ?? manifest.items[0] ?? null)
    : resolveArtwork(manifest, choice);
