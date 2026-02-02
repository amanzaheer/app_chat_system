import { createSlice } from "@reduxjs/toolkit";

/**
 * Theme Slice - Synchronized with ShadCN ThemeProvider
 *
 * IMPORTANT: This uses the same localStorage key as ShadCN ("vite-ui-theme")
 * to ensure both systems stay in sync. The ShadCN ThemeProvider is the
 * source of truth for DOM class management.
 */

const STORAGE_KEY = "vite-ui-theme";

const getInitialTheme = () => {
  // Read from ShadCN's storage key
  const savedTheme = localStorage.getItem(STORAGE_KEY) || "light";
  const isDark = savedTheme === "dark";

  // Let ShadCN ThemeProvider handle DOM updates
  // We just read the initial state here

  return isDark;
};

const themeSlice = createSlice({
  name: "theme",
  initialState: {
    darkMode: getInitialTheme(),
  },
  reducers: {
    toggleTheme: (state) => {
      state.darkMode = !state.darkMode;

      // Update localStorage with ShadCN's key
      // The ShadCN ThemeProvider will pick this up and update the DOM
      const newTheme = state.darkMode ? "dark" : "light";
      localStorage.setItem(STORAGE_KEY, newTheme);

      // Manually update DOM classes for immediate effect
      const html = document.documentElement;
      html.classList.remove("light", "dark");
      html.classList.add(newTheme);

      // Trigger ShadCN theme update by dispatching storage event
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STORAGE_KEY,
          newValue: newTheme,
        })
      );
    },
    setTheme: (state, action) => {
      state.darkMode = action.payload;

      // Update localStorage with ShadCN's key
      const newTheme = state.darkMode ? "dark" : "light";
      localStorage.setItem(STORAGE_KEY, newTheme);

      // Manually update DOM classes for immediate effect
      const html = document.documentElement;
      html.classList.remove("light", "dark");
      html.classList.add(newTheme);

      // Trigger ShadCN theme update
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: STORAGE_KEY,
          newValue: newTheme,
        })
      );
    },
    // Sync Redux state with ShadCN ThemeProvider
    syncTheme: (state, action) => {
      state.darkMode = action.payload;
    },
  },
});

export const { toggleTheme, setTheme, syncTheme } = themeSlice.actions;
export default themeSlice.reducer;
