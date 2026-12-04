import { useSyncExternalStore } from "react";
import { resetHint } from "../../store/gizmoHint";

const DONE_KEY = "isometric-room-builder:tour-done";

const wasDone = () => {
  try {
    return window.localStorage.getItem(DONE_KEY) === "1";
  } catch {
    return false;
  }
};

/** Lives outside React so the toolbar's "?" button can restart the tour */
let state = { open: !wasDone(), run: 0 };
const listeners = new Set<() => void>();
const update = (next: typeof state) => {
  state = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** { open, run }: `run` changes on every start, so the tour restarts from its first step */
export const useTourState = () => useSyncExternalStore(subscribe, () => state);

export const startTour = () => {
  // The move / rotate hint is part of the onboarding: replay it after the tour too
  resetHint();
  update({ open: true, run: state.run + 1 });
};

export const finishTour = () => {
  update({ ...state, open: false });
  try {
    window.localStorage.setItem(DONE_KEY, "1");
  } catch {
    // ignore: the tour would just show again next time
  }
};
