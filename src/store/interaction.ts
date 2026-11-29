import { proxy } from "valtio";
import type { Object3D } from "three";

/**
 * Transient 3D interaction state (Valtio): selection, gizmo mode, part lists.
 * Persistent room data (items, colors, transforms) lives in Redux.
 */

export type GizmoMode = "translate" | "rotate";

/** Pseudo-uid used when walls / floor are selected */
export const ROOM_UID = "__room__";

interface InteractionState {
  /** Item uid, ROOM_UID or null */
  selectedUid: string | null;
  /** Mesh (part) name inside the selected object; null = first part */
  selectedPart: string | null;
  mode: GizmoMode;
  /** Part (mesh) names of every mounted object, published by the 3D side for the UI */
  partsByUid: Record<string, string[]>;
}

export const interaction = proxy<InteractionState>({
  selectedUid: null,
  selectedPart: null,
  mode: "translate",
  partsByUid: {},
});

export const select = (uid: string, part: string | null = null) => {
  interaction.selectedUid = uid;
  interaction.selectedPart = part;
};

export const clearSelection = () => {
  interaction.selectedUid = null;
  interaction.selectedPart = null;
};

export const setGizmoMode = (mode: GizmoMode) => {
  interaction.mode = mode;
};

export const toggleGizmoMode = () => {
  interaction.mode = interaction.mode === "translate" ? "rotate" : "translate";
};

/**
 * Non-reactive registry of mounted scene objects by uid.
 * Used to attach TransformControls without scene.getObjectByName traversal.
 */
export const objectRegistry = new Map<string, Object3D>();
