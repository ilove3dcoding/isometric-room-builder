import { proxy } from "valtio";

export type TransformMode = "translate" | "rotate" | "scale";

interface ControlsState {
  current: string | null;
  mode: number;
  objects: string[];
}

const modes: TransformMode[] = ["translate", "rotate", "scale"];
const state = proxy<ControlsState>({ current: null, mode: 0, objects: [] });

export { modes, state };
