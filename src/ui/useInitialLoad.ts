import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";

/** Loads may start a moment after mount; wait this long before calling the start-up done */
const SETTLE_MS = 400;

let done = false;

/**
 * True once the start-up assets (room, furniture atlas, models) are loaded. Stays true
 * afterwards: later loads (a new artwork) do not bring the start-up loader back.
 */
export const useInitialLoad = () => {
  const active = useProgress((state) => state.active);
  const [ready, setReady] = useState(done);

  useEffect(() => {
    if (ready || active) return;
    const timer = window.setTimeout(() => {
      done = true;
      setReady(true);
    }, SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [active, ready]);

  return ready;
};
