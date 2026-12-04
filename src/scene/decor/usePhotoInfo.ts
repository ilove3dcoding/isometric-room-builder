import { useEffect, useState } from "react";
import { isUploadChoice, peekPhotoInfo, PhotoInfo, photoInfo } from "../../store/photoStore";

/**
 * Uploaded photo for a choice ("upload:<id>"), loaded from IndexedDB; null for other choices,
 * while loading, or when the photo is gone. Photos already in memory are returned at once.
 */
export const usePhotoInfo = (choice: string | undefined): PhotoInfo | null => {
  const [, setLoaded] = useState<string | null>(null);

  useEffect(() => {
    if (!isUploadChoice(choice) || peekPhotoInfo(choice) !== undefined) return;
    let alive = true;
    // Re-render once the photo is in the shared cache
    void photoInfo(choice).then(() => alive && setLoaded(choice));
    return () => {
      alive = false;
    };
  }, [choice]);

  return isUploadChoice(choice) ? (peekPhotoInfo(choice) ?? null) : null;
};
