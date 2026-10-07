import React, { createContext, useContext, useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import { DARK_COLORS, LIGHT_COLORS, type ThemeColors } from "../constants/colors";
import { storage } from "../utils/storage";

export type ThemeMode = "system" | "light" | "dark";

const THEME_STORAGE_KEY = "hired_driver_theme_mode";

interface ThemeContextType {
  mode: ThemeMode;
  isDark: boolean;
  theme: ThemeColors;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextType>({
  mode: "system",
  isDark: false,
  theme: LIGHT_COLORS,
  setThemeMode: async () => {},
  toggleTheme: async () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const deviceColorScheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>("system");
  const [isHydrated, setIsHydrated] = useState(false);

  // Load saved preference on launch
  useEffect(() => {
    let isMounted = true;
    async function loadSavedTheme() {
      try {
        const saved = await storage.getItem(THEME_STORAGE_KEY);
        if (isMounted && saved && (saved === "system" || saved === "light" || saved === "dark")) {
          setMode(saved as ThemeMode);
        }
      } catch (err) {
        console.warn("Could not load stored theme preference", err);
      } finally {
        if (isMounted) setIsHydrated(true);
      }
    }
    loadSavedTheme();
    return () => {
      isMounted = false;
    };
  }, []);

  // Compute active appearance
  const isDark =
    mode === "dark" || (mode === "system" && deviceColorScheme === "dark");

  const theme = isDark ? DARK_COLORS : LIGHT_COLORS;

  const handleSetThemeMode = async (newMode: ThemeMode) => {
    setMode(newMode);
    try {
      await storage.setItem(THEME_STORAGE_KEY, newMode);
    } catch (err) {
      console.warn("Could not persist theme preference", err);
    }
  };

  const handleToggleTheme = async () => {
    const nextMode: ThemeMode = isDark ? "light" : "dark";
    await handleSetThemeMode(nextMode);
  };

  return (
    <ThemeContext.Provider
      value={{
        mode,
        isDark,
        theme,
        setThemeMode: handleSetThemeMode,
        toggleTheme: handleToggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
