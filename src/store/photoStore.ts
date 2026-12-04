/**
 * Photos the user uploads for photo frames. The room is saved in localStorage (≈5 MB for
 * everything), so the images live in IndexedDB instead; the room only stores "upload:<id>".
 * Images are shrunk to PHOTO_MAX_SIZE and re-encoded as JPEG before saving.
 */
const DB_NAME = "isometric-room-builder";
const STORE = "photos";
const PHOTO_MAX_SIZE = 1024;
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

const shrink = async (file: Blob): Promise<Blob> => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_MAX_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("encode"))), "image/jpeg", 0.88)
  );
};

/** Save an uploaded image; returns the choice to store in the item ("upload:<id>") */
export const savePhoto = async (file: Blob): Promise<string> => {
  const blob = await shrink(file);
  const id = crypto.randomUUID();
  await withStore("readwrite", (store) => store.put(blob, id));
  return UPLOAD_PREFIX + id;
};

/** Object URLs of loaded photos, kept for the session (shared by every frame showing it) */
const urls = new Map<string, Promise<string | null>>();

export const photoUrl = (choice: string): Promise<string | null> => {
  let url = urls.get(choice);
  if (!url) {
    const id = choice.slice(UPLOAD_PREFIX.length);
    url = withStore<Blob | undefined>("readonly", (store) => store.get(id))
      .then((blob) => (blob ? URL.createObjectURL(blob) : null))
      .catch(() => null);
    urls.set(choice, url);
  }
  return url;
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
