import { configureStore } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import roomReducer from "./roomSlice";
import { loadRoom, persistRoom } from "./persistence";

const savedRoom = loadRoom();

export const store = configureStore({
  reducer: {
    room: roomReducer,
  },
  preloadedState: savedRoom ? { room: savedRoom } : undefined,
});

persistRoom(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

export const selectItems = (state: RootState) => state.room.items;
export const selectSurfaces = (state: RootState) => state.room.surfaces;
export const selectItemByUid = (uid: string | null) => (state: RootState) =>
  uid ? state.room.items.find((item) => item.uid === uid) : undefined;
