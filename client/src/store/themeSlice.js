import { createSlice } from '@reduxjs/toolkit';

const getInitialDark = () => {
  const saved = localStorage.getItem('darkMode');
  if (saved !== null) return JSON.parse(saved);
  return false;
};

const themeSlice = createSlice({
  name: 'theme',
  initialState: {
    darkMode: getInitialDark(),
  },
  reducers: {
    setTheme: (state, action) => {
      state.darkMode = action.payload;
      localStorage.setItem('darkMode', JSON.stringify(state.darkMode));
    },
  },
});

export const { setTheme } = themeSlice.actions;
export default themeSlice.reducer;
