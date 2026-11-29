import { createAction, Reducer, UnknownAction } from "@reduxjs/toolkit";

export interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

export const undo = createAction("history/undo");
export const redo = createAction("history/redo");

const LIMIT = 100;
const COALESCE_WINDOW_MS = 1000;

interface Options {
  /** Action types folded into the current step (no new entry) */
  merge?: readonly string[];
}

const coalesceKey = (action: UnknownAction): string | undefined => {
  const meta = (action as { meta?: { coalesce?: unknown } }).meta;
  return typeof meta?.coalesce === "string" ? meta.coalesce : undefined;
};

/**
 * Snapshot-based undo/redo. Redux state is immutable, so each step only stores
 * a reference to the previous room — structural sharing keeps it cheap.
 */
export const undoable = <T>(reducer: Reducer<T>, options: Options = {}) => {
  const merge = new Set(options.merge ?? []);
  let lastKey: string | undefined;
  let lastTime = 0;

  const initial = (present: T): History<T> => ({ past: [], present, future: [] });

  return (state: History<T> | undefined, action: UnknownAction): History<T> => {
    if (!state) return initial(reducer(undefined, action));
    const { past, present, future } = state;

    if (undo.match(action)) {
      if (!past.length) return state;
      lastKey = undefined;
      return {
        past: past.slice(0, -1),
        present: past[past.length - 1],
        future: [present, ...future],
      };
    }
    if (redo.match(action)) {
      if (!future.length) return state;
      lastKey = undefined;
      return { past: [...past, present], present: future[0], future: future.slice(1) };
    }

    const next = reducer(present, action);
    if (next === present) return state;

    if (merge.has(action.type)) {
      // If merging makes the step a no-op (e.g. add + cancel), drop the step entirely
      const previous = past[past.length - 1];
      if (previous !== undefined && JSON.stringify(previous) === JSON.stringify(next)) {
        return { past: past.slice(0, -1), present: previous, future };
      }
      return { ...state, present: next };
    }

    const key = coalesceKey(action);
    const now = Date.now();
    const coalesce = key !== undefined && key === lastKey && now - lastTime < COALESCE_WINDOW_MS;
    lastKey = key;
    lastTime = now;
    if (coalesce) return { ...state, present: next, future: [] };

    return { past: [...past, present].slice(-LIMIT), present: next, future: [] };
  };
};

export const historyFrom = <T>(present: T): History<T> => ({ past: [], present, future: [] });
