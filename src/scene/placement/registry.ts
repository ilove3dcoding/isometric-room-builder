import type { Object3D } from "three";
import type { Placement } from "../../catalog/catalog";
import type { Footprint } from "./footprint";

export interface SceneEntry {
  object: Object3D;
  placement: Placement;
  /** Local XZ footprint in pivot space, shrunk by the collision margin */
  footprint: Footprint;
  /** Vertical extent in pivot space */
  minY: number;
  maxY: number;
  /** Other items can be placed on top of it */
  isSupport: boolean;
  /** Surface items: the support they stand on */
  supportUid?: string;
}

/**
 * Non-reactive registry of mounted items by uid.
 * Read by TransformControls and placement checks; never drives React renders.
 */
export const sceneRegistry = new Map<string, SceneEntry>();
