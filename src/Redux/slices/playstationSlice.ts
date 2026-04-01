import { Playstation } from '../../types';
import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  playstations: [] as Playstation[],
};

const playstationSlice = createSlice({
  name: 'playstations',
  initialState,
  reducers: {
    setPlaystations: (state, action) => {
      state.playstations = action.payload;
    },
    addPlaystation: (state, action) => {
      state.playstations.push(action.payload);
    },
    removePlaystation: (state, action) => {
      state.playstations = state.playstations.filter(
        (ps) => ps.PlayStationID !== action.payload
      );
    },
  },
});

export const { setPlaystations, addPlaystation, removePlaystation } = playstationSlice.actions;
export default playstationSlice.reducer;
