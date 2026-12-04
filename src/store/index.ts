import { configureStore } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import roomReducer, { MERGE_INTO_HISTORY } from "./roomSlice";
import { historyFrom, undoable } from "./history";
import { loadRoom, persistRoom } from "./persistence";
import { prunePhotos } from "./photoStore";

const savedRoom = loadRoom();

export const store = configureStore({
  reducer: {
    room: undoable(roomReducer, { merge: MERGE_INTO_HISTORY }),
  },
  preloadedState: savedRoom ? { room: historyFrom(savedRoom) } : undefined,
});

persistRoom(store);
// Uploaded photos no frame uses any more (deleted frames, replaced photos)
// Photo frames and paintings share the uploaded photos
void prunePhotos(
  (savedRoom?.items ?? []).flatMap((item) => [item.options?.photo ?? "", item.options?.artwork ?? ""])
);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

export const selectRoom = (state: RootState) => state.room.present;
export const selectItems = (state: RootState) => state.room.present.items;
export const selectSurfaces = (state: RootState) => state.room.present.surfaces;
export const selectBackground = (state: RootState) => state.room.present.background;
export const selectItemByUid = (uid: string | null) => (state: RootState) =>
  uid ? state.room.present.items.find((item) => item.uid === uid) : undefined;
export const selectCanUndo = (state: RootState) => state.room.past.length > 0;
export const selectCanRedo = (state: RootState) => state.room.future.length > 0;
