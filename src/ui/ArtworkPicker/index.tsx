import { ChangeEvent, FC, useEffect, useState } from "react";
import { usePhotoInfo } from "../../scene/decor/usePhotoInfo";
import {
  NO_ARTWORK,
  resolveArtwork,
  resolvePhotoPreset,
  useArtworkManifest,
} from "../../catalog/artworks";
import { forgetPhoto, setItemOption } from "../../store/roomSlice";
import { useAppDispatch } from "../../store";
import {
  deletePhoto,
  isUploadChoice,
  listPhotos,
  PAINTING_MAX_SIZE,
  PHOTO_MAX_SIZE,
  savePhoto,
  subscribePhotos,
} from "../../store/photoStore";
import { showNotice } from "../../store/interaction";
import "./index.scss";

interface ArtworkPickerProps {
  uid: string;
  choice: string | undefined;
  /** Item option the choice is stored in */
  optionKey?: "artwork" | "photo";
  title?: string;
  /** The user's own pictures (kept in IndexedDB, see store/photoStore) */
  allowUpload?: boolean;
}

/** Uploaded photos (shared by photo frames and paintings), newest first */
const usePhotoLibrary = (enabled: boolean) => {
  const [photos, setPhotos] = useState<string[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const refresh = () => void listPhotos().then((list) => alive && setPhotos(list.reverse()));
    refresh();
    const unsubscribe = subscribePhotos(refresh);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [enabled]);
  return photos;
};

interface UploadedTileProps {
  choice: string;
  active: boolean;
  onPick: () => void;
  onDelete: () => void;
}

const UploadedTile: FC<UploadedTileProps> = ({ choice, active, onPick, onDelete }) => {
  const info = usePhotoInfo(choice);
  if (!info) return null;
  return (
    <div className="artwork-tile-wrap">
      <button
        type="button"
        className={`artwork-tile${active ? " active" : ""}`}
        onClick={onPick}
        title="Your photo"
      >
        <img src={info.url} alt="Your photo" />
      </button>
      <button
        type="button"
        className="artwork-tile-delete"
        onClick={onDelete}
        title="Delete photo"
        aria-label="Delete photo"
      >
        <svg id="icon-close" viewBox="0 0 20 20">
          <path d="M10 8.586l-7.071-7.071-1.414 1.414 7.071 7.071-7.071 7.071 1.414 1.414 7.071-7.071 7.071 7.071 1.414-1.414-7.071-7.071 7.071-7.071-1.414-1.414-7.071 7.071z"></path>
        </svg>
      </button>
    </div>
  );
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
  const library = usePhotoLibrary(allowUpload);
  const [busy, setBusy] = useState(false);
  const choose = (value: string) => dispatch(setItemOption({ uid, key: optionKey, value }));
  const base = import.meta.env.BASE_URL;

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // the same file can be picked again
    if (!file) return;
    setBusy(true);
    try {
      // Paintings are big on the wall: keep more pixels than for a small photo frame
      choose(await savePhoto(file, optionKey === "artwork" ? PAINTING_MAX_SIZE : PHOTO_MAX_SIZE));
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
          <label className={`artwork-tile upload${busy ? " busy" : ""}`} title="Upload your photo">
            <span>+ Upload</span>
            <input type="file" accept="image/*" onChange={upload} disabled={busy} />
          </label>
        )}
        {library.map((photo) => (
          <UploadedTile
            key={photo}
            choice={photo}
            active={photo === choice}
            onPick={() => choose(photo)}
            onDelete={() => {
              void deletePhoto(photo);
              // Frames / paintings showing it return to their default picture (one undo step)
              dispatch(forgetPhoto(photo));
              showNotice("Photo deleted");
            }}
          />
        ))}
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
