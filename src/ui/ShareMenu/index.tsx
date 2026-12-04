import { FC, useEffect, useRef, useState } from "react";
import { captureRoom } from "../../scene/capture/roomSnapshot";
import { showNotice } from "../../store/interaction";
import "./index.scss";

interface Shot {
  file: File;
  url: string;
}

const fileName = () => `isometric-room-${new Date().toISOString().slice(0, 10)}.png`;

const canCopyImage = () =>
  typeof window !== "undefined" && "ClipboardItem" in window && !!navigator.clipboard?.write;

const canShareFile = (file: File) =>
  typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });

const ShareIcon: FC = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" className="share-icon">
    <path
      d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Toolbar "Share" button. Opening the menu takes the picture right away, so "Share…" can call
 * `navigator.share` synchronously inside the click (Safari drops the user gesture otherwise).
 */
const ShareMenu: FC = () => {
  const [open, setOpen] = useState(false);
  const [shot, setShot] = useState<Shot | null>(null);
  const [failed, setFailed] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // Ignores a capture that finishes after the menu was closed or reopened
  const requestRef = useRef(0);

  const close = () => {
    requestRef.current++;
    setOpen(false);
    setShot(null);
  };

  const toggle = () => {
    if (open) return close();
    const request = ++requestRef.current;
    setOpen(true);
    setShot(null);
    setFailed(false);
    captureRoom()
      .then((blob) => {
        if (request !== requestRef.current) return;
        const file = new File([blob], fileName(), { type: "image/png" });
        setShot({ file, url: URL.createObjectURL(file) });
      })
      .catch(() => request === requestRef.current && setFailed(true));
  };

  // Object URLs are released together with the picture
  useEffect(() => (shot ? () => URL.revokeObjectURL(shot.url) : undefined), [shot]);

  // Click outside / Escape closes the menu
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const download = () => {
    if (!shot) return;
    const link = document.createElement("a");
    link.href = shot.url;
    link.download = shot.file.name;
    link.click();
    showNotice("Image saved");
    close();
  };

  const copy = async () => {
    if (!shot) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": shot.file })]);
      showNotice("Image copied — paste it into a chat");
    } catch {
      showNotice("Could not copy the image");
    }
    close();
  };

  const share = async () => {
    if (!shot) return;
    const link = `${window.location.origin}${window.location.pathname}`;
    try {
      await navigator.share({
        files: [shot.file],
        title: "My isometric room",
        text: `Made with Isometric Room Builder — ${link}`,
      });
    } catch (error) {
      // The user closed the share sheet
      if ((error as DOMException).name !== "AbortError") showNotice("Could not share the image");
    }
    close();
  };

  return (
    <div className="share-menu" ref={rootRef}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="menu"
        title="Share a picture of your room"
        aria-label="Share"
      >
        <ShareIcon /> <span className="toolbar-label">Share</span>
      </button>
      {open && (
        <div className="share-popover" role="menu">
          <div className={`share-preview${shot ? " ready" : ""}`}>
            {shot ? (
              <img src={shot.url} alt="Picture of your room" />
            ) : failed ? (
              <span>Could not take a picture</span>
            ) : (
              <span className="share-spinner" aria-label="Taking a picture" />
            )}
          </div>
          {shot && canShareFile(shot.file) && (
            <button type="button" role="menuitem" className="primary" onClick={share}>
              Share…
            </button>
          )}
          <button type="button" role="menuitem" onClick={download} disabled={!shot}>
            Download image
          </button>
          {canCopyImage() && (
            <button type="button" role="menuitem" onClick={copy} disabled={!shot}>
              Copy image
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default ShareMenu;
