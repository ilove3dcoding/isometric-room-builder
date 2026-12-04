/**
 * Photos the user uploads for photo frames and paintings. The room is saved in localStorage
 * (≈5 MB for everything), so the images live in IndexedDB instead; the room only stores
 * "upload:<id>". Images are shrunk (PHOTO_MAX_SIZE / PAINTING_MAX_SIZE) and re-encoded as JPEG.
 * One library for both: a photo uploaded for a frame can be hung as a painting and vice versa.
 */
const DB_NAME = "isometric-room-builder";
const STORE = "photos";
/** Small photo frames */
export const PHOTO_MAX_SIZE = 1024;
/** Paintings are much larger on the wall */
export const PAINTING_MAX_SIZE = 2048;
export const UPLOAD_PREFIX = "upload:";

export const isUploadChoice = (choice: string | undefined): choice is string =>
  !!choice && choice.startsWith(UPLOAD_PREFIX);

const openDb = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const withStore = async <T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> => {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
};

/** A stored photo ready to show: object URL + pixel size (the painting frame adapts to it) */
export interface PhotoInfo {
  url: string;
  width: number;
  height: number;
}

const shrink = async (file: Blob, maxSize: number) => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.88)
  );
  return { blob, width: canvas.width, height: canvas.height };
};

/** Loaded photos, kept for the session (shared by every frame and painting showing them) */
const pending = new Map<string, Promise<PhotoInfo | null>>();
const loaded = new Map<string, PhotoInfo | null>();
const libraryListeners = new Set<() => void>();

const remember = (choice: string, info: PhotoInfo | null) => {
  loaded.set(choice, info);
  pending.set(choice, Promise.resolve(info));
};

/** Size is read from the stored image itself: older saves kept only the blob */
const describe = async (blob: Blob): Promise<PhotoInfo> => {
  const bitmap = await createImageBitmap(blob);
  const info = { url: URL.createObjectURL(blob), width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return info;
};

/** Save an uploaded image; returns the choice to store in the item ("upload:<id>") */
export const savePhoto = async (file: Blob, maxSize = PHOTO_MAX_SIZE): Promise<string> => {
  const { blob, width, height } = await shrink(file, maxSize);
  // Time first: IndexedDB returns keys sorted, so the library lists photos in upload order
  const id = `${Date.now().toString(36).padStart(10, "0")}-${crypto.randomUUID()}`;
  await withStore("readwrite", (store) => store.put(blob, id));
  const choice = UPLOAD_PREFIX + id;
  // Ready right away: the new photo shows without a blank frame in between
  remember(choice, { url: URL.createObjectURL(blob), width, height });
  libraryListeners.forEach((listener) => listener());
  return choice;
};

export const photoInfo = (choice: string): Promise<PhotoInfo | null> => {
  let info = pending.get(choice);
  if (!info) {
    const id = choice.slice(UPLOAD_PREFIX.length);
    info = withStore<Blob | undefined>("readonly", (store) => store.get(id))
      .then((blob) => (blob ? describe(blob) : null))
      .catch(() => null);
    pending.set(choice, info);
    void info.then((value) => loaded.set(choice, value));
  }
  return info;
};

/** Already loaded photo (undefined while it is still being read) */
export const peekPhotoInfo = (choice: string): PhotoInfo | null | undefined => loaded.get(choice);

export const photoUrl = (choice: string): Promise<string | null> =>
  photoInfo(choice).then((info) => info?.url ?? null);

/** Every stored photo as a choice ("upload:<id>"), oldest first (older plain-UUID ids unordered) */
export const listPhotos = async (): Promise<string[]> => {
  try {
    const keys = await withStore("readonly", (store) => store.getAllKeys());
    return keys.map((key) => UPLOAD_PREFIX + String(key));
  } catch {
    return [];
  }
};

/**
 * Remove a photo from the library. Items still pointing at it (e.g. after an undo) show
 * a blank canvas / the plain frame part.
 */
export const deletePhoto = async (choice: string) => {
  const id = choice.slice(UPLOAD_PREFIX.length);
  try {
    await withStore("readwrite", (store) => store.delete(id));
  } catch {
    // IndexedDB unavailable: nothing was stored
  }
  const info = loaded.get(choice);
  remember(choice, null);
  // Textures already on the GPU keep their pixels; the URL is only needed for new loads
  if (info) URL.revokeObjectURL(info.url);
  libraryListeners.forEach((listener) => listener());
};

/** Called after every upload / delete (the pickers refresh their "your photos" tiles) */
export const subscribePhotos = (listener: () => void) => {
  libraryListeners.add(listener);
  return () => {
    libraryListeners.delete(listener);
  };
};

/** Delete stored photos the room no longer uses (called once at startup) */
export const prunePhotos = async (used: readonly string[]) => {
  try {
    const keep = new Set(used.filter(isUploadChoice).map((c) => c.slice(UPLOAD_PREFIX.length)));
    const keys = await withStore("readonly", (store) => store.getAllKeys());
    await Promise.all(
      keys
        .filter((key) => !keep.has(String(key)))
        .map((key) => withStore("readwrite", (store) => store.delete(key)))
    );
  } catch {
    // IndexedDB unavailable (private mode): nothing to clean
  }
};
