import { useEffect } from "react";
import { selectItems, useAppSelector } from "../store";
import { clearSelection, interaction, ROOM_UID } from "../store/interaction";

/** Drop a selection whose item disappeared (undo, redo, reset, removed with its support) */
export const useSelectionGuard = () => {
  const items = useAppSelector(selectItems);

  useEffect(() => {
    const uid = interaction.selectedUid;
    if (uid && uid !== ROOM_UID && !items.some((item) => item.uid === uid)) {
      clearSelection();
    }
  }, [items]);
};
