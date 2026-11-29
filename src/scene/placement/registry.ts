import type { Object3D } from "three";
import type { Placement } from "../../catalog/catalog";
import type { Footprint } from "./footprint";

export interface SceneEntry {
  object: Object3D;
  /** Local XZ footprint (already shrunk by the collision margin) */
  footprint: Footprint;
  placement: Placement;
}

/**
 * Non-reactive registry of mounted items by uid.
 * Read by TransformControls and placement checks; never drives React renders.
 */
export const sceneRegistry = new Map<string, SceneEntry>();
