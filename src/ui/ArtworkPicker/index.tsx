import { ChangeEvent, FC, useEffect, useState } from "react";
import {
  NO_ARTWORK,
  resolveArtwork,
  resolvePhotoPreset,
  useArtworkManifest,
} from "../../catalog/artworks";
import { setItemOption } from "../../store/roomSlice";
import { useAppDispatch } from "../../store";
import { isUploadChoice, photoUrl, savePhoto } from "../../store/photoStore";
import { showNotice } from "../../store/interaction";
import "./index.scss";

interface ArtworkPickerProps {
  uid: string;
  choice: string | undefined;
  /** Item option the choice is stored in */
  optionKey?: "artwork" | "photo";
  title?: string;
  /** Photo frames: the user's own picture (kept in IndexedDB, see store/photoStore) */
  allowUpload?: boolean;
}

/** Thumbnail of the uploaded photo currently in the frame */
const useUploadPreview = (choice: string | undefined) => {
  const [preview, setPreview] = useState<{ choice: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!isUploadChoice(choice)) return;
    let alive = true;
    photoUrl(choice).then((url) => alive && setPreview({ choice, url }));
    return () => {
      alive = false;
    };
  }, [choice]);
  return isUploadChoice(choice) && preview?.choice === choice ? preview.url : null;
};

/** Artwork (painting) or photo (photo frame) choice. Suspends until the manifest is loaded. */
const ArtworkPicker: FC<ArtworkPickerProps> = ({
  uid,
  choice,
  optionKey = "artwork",
  title = "Artwork",
  allowUpload = false,
}) => {
  const manifest = useArtworkManifest();
  const dispatch = useAppDispatch();
  const uploaded = isUploadChoice(choice);
  const resolve = optionKey === "photo" ? resolvePhotoPreset : resolveArtwork;
  const current = uploaded ? null : resolve(manifest, choice);
  const uploadPreview = useUploadPreview(choice);
  const [busy, setBusy] = useState(false);
  const choose = (value: string) => dispatch(setItemOption({ uid, key: optionKey, value }));
  const base = import.meta.env.BASE_URL;

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // the same file can be picked again
    if (!file) return;
    setBusy(true);
    try {
      choose(await savePhoto(file));
    } catch {
      showNotice("Could not read this image — try a JPEG or PNG");
    } finally {
      setBusy(false);
    }
  };

  if (!manifest.items.length && !allowUpload) {
    return (
      <p className="artwork-empty">
        No artworks downloaded yet — run <code>npm run artworks</code>.
      </p>
    );
  }

  return (
    <section className="artwork-picker">
      <h3>{title}</h3>
      <div className="artwork-grid">
        {allowUpload && (
          <label
            className={`artwork-tile upload${uploaded ? " active" : ""}${busy ? " busy" : ""}`}
            title="Upload your photo"
          >
            {uploadPreview ? <img src={uploadPreview} alt="Your photo" /> : <span>Upload</span>}
            <input type="file" accept="image/*" onChange={upload} disabled={busy} />
          </label>
        )}
        <button
          type="button"
          className={`artwork-tile blank${current || uploaded ? "" : " active"}`}
          onClick={() => choose(NO_ARTWORK)}
          title="Blank"
        />
        {manifest.items.map((artwork) => (
          <button
            type="button"
            key={artwork.id}
            className={`artwork-tile${current?.id === artwork.id ? " active" : ""}`}
            onClick={() => choose(artwork.id)}
            title={`${artwork.artist} — ${artwork.title} (${artwork.period})`}
          >
            <img src={`${base}${artwork.thumb}`} alt={artwork.title} loading="lazy" />
          </button>
        ))}
      </div>
      {current && (
        <p className="artwork-credit">
          <a href={current.url} target="_blank" rel="noreferrer">
            {current.artist}, <em>{current.title}</em>, {current.period}
          </a>
          <br />
          {manifest.source} ·{" "}
          <a href={current.rights} target="_blank" rel="noreferrer">
            Public Domain
          </a>
        </p>
      )}
      {uploaded && <p className="artwork-credit">Your photo is stored in this browser only.</p>}
    </section>
  );
};

export default ArtworkPicker;
