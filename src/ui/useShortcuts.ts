import { useEffect } from "react";
import { useAppDispatch } from "../store";
import { removeItem } from "../store/roomSlice";
import { redo, undo } from "../store/history";
import { sceneRegistry } from "../scene/placement/registry";
import { canRotate } from "../scene/placement/rules";
import {
  clearSelection,
  interaction,
  ROOM_UID,
  toggleGizmoMode,
} from "../store/interaction";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/**
 * Delete / Backspace — remove, Escape — deselect, R — toggle move/rotate,
 * Ctrl/⌘+Z — undo, Ctrl/⌘+Shift+Z or Ctrl+Y — redo
 */
export const useShortcuts = () => {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const uid = interaction.selectedUid;

      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === "z") {
          e.preventDefault();
          dispatch(e.shiftKey ? redo() : undo());
        } else if (key === "y") {
          e.preventDefault();
          dispatch(redo());
        }
        return;
      }

      if (e.key === "Escape") {
        clearSelection();
      } else if (uid && uid !== ROOM_UID) {
        if (e.key === "Delete" || e.key === "Backspace") {
          clearSelection();
          dispatch(removeItem(uid));
        } else if (e.key.toLowerCase() === "r") {
          const entry = sceneRegistry.get(uid);
          if (entry && canRotate(entry.placement)) toggleGizmoMode();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispatch]);
};
