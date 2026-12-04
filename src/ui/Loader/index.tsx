import { FC, useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";
import { useInitialLoad } from "../useInitialLoad";
import "./index.scss";

const FADE_MS = 400;

/**
 * Start-up: a translucent veil over the room with a progress ring, faded out once everything
 * is loaded. Later loads (a model or a photo) only show a small spinner in the corner.
 */
const Loader: FC = () => {
  const ready = useInitialLoad();
  const progress = useProgress((state) => state.progress);
  const active = useProgress((state) => state.active);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setGone(true), FADE_MS);
    return () => window.clearTimeout(timer);
  }, [ready]);

  const percent = Math.round(Math.min(Math.max(progress, 0), 100));

  return (
    <>
      {!gone && (
        <div
          className={`loader${ready ? " loader-done" : ""}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label="Loading the room"
        >
          <div className="loader-ring" style={{ "--progress": `${percent}%` } as React.CSSProperties}>
            <span>{percent}%</span>
          </div>
        </div>
      )}
      {gone && active && <div className="loader-mini" aria-label="Loading" role="status" />}
    </>
  );
};

export default Loader;
