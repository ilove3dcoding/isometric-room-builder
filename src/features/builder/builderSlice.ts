import { createSlice } from "@reduxjs/toolkit";

export const builderSlice = createSlice({
  name: "builder",
  initialState: {
    editMode: false,
  },
  reducers: {
    // TODO(phase 1): real builder state (placed items, colors)
    activeModel: () => {},
  },
});

export const { activeModel } = builderSlice.actions;

export default builderSlice.reducer;
