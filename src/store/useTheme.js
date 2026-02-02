import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "./hooks";
import { toggleTheme, setTheme } from "./slices/themeSlice";

export const useTheme = () => {
  const dispatch = useAppDispatch();
  const { darkMode } = useAppSelector((state) => state.theme);

  const toggleThemeHandler = useCallback(() => {
    dispatch(toggleTheme());
  }, [dispatch]);

  const setThemeHandler = useCallback(
    (isDark) => {
      dispatch(setTheme(isDark));
    },
    [dispatch]
  );

  return {
    darkMode,
    toggleTheme: toggleThemeHandler,
    setTheme: setThemeHandler,
  };
};
