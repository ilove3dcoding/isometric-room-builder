import { proxy } from "valtio";

/**
 * "How to move / rotate" hint shown the first time an item is selected (Valtio, transient UI).
 * Each part is shown until the user does it once (or dismisses it), then remembered.
 */

const STORAGE_KEY = "isometric-room-builder:gizmo-hint";

interface HintProgress {
  /** The user has moved an item with the gizmo (or closed the move hint) */
  moveDone: boolean;
  /** The user has rotated an item (or closed the rotate hint) */
  rotateDone: boolean;
}

const read = (): HintProgress => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<HintProgress>;
    return { moveDone: saved.moveDone === true, rotateDone: saved.rotateDone === true };
  } catch {
    return { moveDone: false, rotateDone: false };
  }
};

export const gizmoHint = proxy<HintProgress>(read());

/**
 * Screen point (CSS px) of the selected item, written by the 3D side every frame while the hint
 * is visible. Separate proxy: its frequent updates re-render only the hint card.
 */
export const gizmoAnchor = proxy({ x: 0, y: 0, visible: false });

const save = () => {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ moveDone: gizmoHint.moveDone, rotateDone: gizmoHint.rotateDone })
    );
  } catch {
    // ignore: the hint would just show again next time
  }
};

export type HintStep = "move" | "rotate";

/** Current hint step for a selected item, or null when nothing is left to explain */
export const hintStepFor = (progress: HintProgress, rotatable: boolean): HintStep | null => {
  if (!progress.moveDone) return "move";
  if (rotatable && !progress.rotateDone) return "rotate";
  return null;
};

/** The user did it (dragged / rotated) or dismissed that part of the hint */
export const completeHint = (step: HintStep) => {
  const key = step === "move" ? "moveDone" : "rotateDone";
  if (gizmoHint[key]) return;
  gizmoHint[key] = true;
  save();
};

/** "?" in the toolbar replays everything, this hint included */
export const resetHint = () => {
  gizmoHint.moveDone = false;
  gizmoHint.rotateDone = false;
  save();
};

/**
 * Step the hint card is showing right now (null = hidden), published by the UI for the 3D
 * side: it pulses the gizmo and tracks the anchor only while a hint is on screen.
 */
export const hintView = proxy<{ step: HintStep | null }>({ step: null });
