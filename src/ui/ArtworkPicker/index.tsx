import { FC } from "react";
import { NO_ARTWORK, resolveArtwork, useArtworkManifest } from "../../catalog/artworks";
import { setItemOption } from "../../store/roomSlice";
import { useAppDispatch } from "../../store";
import "./index.scss";

interface ArtworkPickerProps {
  uid: string;
  choice: string | undefined;
}

/** Artwork choice for a painting. Suspends until the manifest is loaded. */
const ArtworkPicker: FC<ArtworkPickerProps> = ({ uid, choice }) => {
  const manifest = useArtworkManifest();
  const dispatch = useAppDispatch();
  const current = resolveArtwork(manifest, choice);
  const choose = (value: string) => dispatch(setItemOption({ uid, key: "artwork", value }));
  const base = import.meta.env.BASE_URL;

  if (!manifest.items.length) {
    return (
      <p className="artwork-empty">
        No artworks downloaded yet — run <code>npm run artworks</code>.
      </p>
    );
  }

  return (
    <section className="artwork-picker">
      <h3>Artwork</h3>
      <div className="artwork-grid">
        <button
          type="button"
          className={`artwork-tile blank${current ? "" : " active"}`}
          onClick={() => choose(NO_ARTWORK)}
          title="Blank canvas"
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
    </section>
  );
};

export default ArtworkPicker;
