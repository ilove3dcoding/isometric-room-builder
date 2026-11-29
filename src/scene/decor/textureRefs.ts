import { useEffect } from "react";
import type { Texture } from "three";
import { useTexture } from "@react-three/drei";

/**
 * Reference counting for textures loaded with drei's useTexture (which caches them forever).
 * When no mounted component uses a URL any more, the texture is disposed (GPU memory freed)
 * and dropped from the cache, so it would be loaded again if needed.
 *
 * Release is deferred: switching A → B → A quickly, or StrictMode's mount/unmount/mount,
 * must not dispose a texture that is about to be used again.
 */
const RELEASE_DELAY_MS = 2000;

const counts = new Map<string, number>();
const timers = new Map<string, number>();
const textures = new Map<string, Texture>();

const retain = (url: string, texture: Texture) => {
  textures.set(url, texture);
  counts.set(url, (counts.get(url) ?? 0) + 1);
  window.clearTimeout(timers.get(url));
  timers.delete(url);
};

const release = (url: string) => {
  const count = (counts.get(url) ?? 1) - 1;
  if (count > 0) {
    counts.set(url, count);
    return;
  }
  counts.delete(url);
  timers.set(
    url,
    window.setTimeout(() => {
      timers.delete(url);
      if (counts.has(url)) return; // retained again in the meantime
      textures.get(url)?.dispose();
      textures.delete(url);
      useTexture.clear(url);
    }, RELEASE_DELAY_MS)
  );
};

/** Keep `texture` (loaded from `url` via useTexture) alive while the calling component is mounted */
export const useTextureRef = (url: string, texture: Texture) => {
  useEffect(() => {
    retain(url, texture);
    return () => release(url);
  }, [url, texture]);
};

/** Debug / tests: URLs currently retained */
export const retainedTextureUrls = () => [...counts.keys()];
