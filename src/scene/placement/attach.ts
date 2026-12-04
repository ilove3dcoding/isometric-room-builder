import type { Object3D } from "three";
import type { PlacedItem, TransformUpdate } from "../../store/roomSlice";
import type { Transform } from "./rules";
import { getYaw } from "./rules";

/** Normalize yaw to (-π, π] */
export const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/**
 * Move `child` rigidly with its support: same offset in the support's local frame.
 * three.js Y rotation: x' = x·cos + z·sin, z' = −x·sin + z·cos
 */
const carry = (child: Transform, from: Transform, to: Transform): Transform => {
  const dRot = to.rotationY - from.rotationY;
  const cos = Math.cos(dRot);
  const sin = Math.sin(dRot);
  const dx = child.position[0] - from.position[0];
  const dz = child.position[2] - from.position[2];
  return {
    position: [
      to.position[0] + dx * cos + dz * sin,
      child.position[1] + (to.position[1] - from.position[1]),
      to.position[2] - dx * sin + dz * cos,
    ],
    rotationY: wrapAngle(child.rotationY + dRot),
  };
};

/** Everything standing on `supportUid`, directly or on top of something else (stacked books) */
export const descendantsOf = (items: readonly PlacedItem[], supportUid: string): PlacedItem[] => {
  const result: PlacedItem[] = [];
  const queue = [supportUid];
  while (queue.length) {
    const parent = queue.shift()!;
    items.forEach((item) => {
      if (item.supportUid === parent && !result.includes(item)) {
        result.push(item);
        queue.push(item.uid);
      }
    });
  }
  return result;
};

/** Store updates for everything standing on `supportUid` when it moves from → to */
export const carryChildren = (
  items: readonly PlacedItem[],
  supportUid: string,
  from: Transform,
  to: Transform
): TransformUpdate[] =>
  descendantsOf(items, supportUid).map((item) => ({
    uid: item.uid,
    supportUid: item.supportUid,
    ...carry(item, from, to),
  }));

export interface AttachedChild {
  uid: string;
  /** What it stands on (the dragged item or another child) */
  supportUid: string | undefined;
  object: Object3D;
  /** Child transform at drag start */
  start: Transform;
}

/** Live update of child objects while the support is being dragged (no store writes) */
export const moveAttached = (children: readonly AttachedChild[], from: Transform, to: Transform) =>
  children.map(({ uid, supportUid, object, start }) => {
    const next = carry(start, from, to);
    object.position.set(...next.position);
    object.rotation.set(0, next.rotationY, 0);
    return { uid, supportUid, ...next };
  });

export const transformOf = (object: Object3D): Transform => ({
  position: [object.position.x, object.position.y, object.position.z],
  rotationY: getYaw(object),
});
