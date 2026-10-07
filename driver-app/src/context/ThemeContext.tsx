import React, { createContext, useContext, useEffect, useState } from "react";
import { Appearance, useColorScheme } from "react-native";
import { DARK_COLORS, LIGHT_COLORS, type ThemeColors } from "../constants/colors";
import { storage } from "../utils/storage";

export type ThemeMode = "system" | "light" | "dark";

const THEME_STORAGE_KEY = "hired_driver_theme_mode";
const USER_KEY = "hired_driver_user";

interface ThemeContextType {
  mode: ThemeMode;
  isDark: boolean;
  theme: ThemeColors;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
  syncUserDeviceTheme: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextType>({
  mode: "light",
  isDark: false,
  theme: LIGHT_COLORS,
  setThemeMode: async () => {},
  toggleTheme: async () => {},
  syncUserDeviceTheme: async () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<ThemeMode>("light");
  const [isHydrated, setIsHydrated] = useState(false);

  // Load saved preference from localStorage/SecureStore if user previously changed it
  useEffect(() => {
    let isMounted = true;
    async function loadSavedTheme() {
      try {
        const saved = await storage.getItem(THEME_STORAGE_KEY);
        if (isMounted && saved && (saved === "light" || saved === "dark")) {
          setMode(saved as ThemeMode);
          return;
        }

        // Default to light mode
        if (isMounted) {
          setMode("light");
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

  const isDark = mode === "dark";
  const theme = isDark ? DARK_COLORS : LIGHT_COLORS;

  const handleSetThemeMode = async (newMode: ThemeMode) => {
    setMode(newMode);
    try {
      await storage.setItem(THEME_STORAGE_KEY, newMode);

      // Also persist to user profile data if available
      const userRaw = await storage.getItem(USER_KEY);
      if (userRaw) {
        try {
          const userObj = JSON.parse(userRaw);
          userObj.device_theme = newMode;
          await storage.setItem(USER_KEY, JSON.stringify(userObj));
        } catch {}
      }
    } catch (err) {
      console.warn("Could not persist theme preference", err);
    }
  };

  const handleToggleTheme = async () => {
    const nextMode: ThemeMode = isDark ? "light" : "dark";
    await handleSetThemeMode(nextMode);
  };

  /**
   * Called on Dashboard (HomeScreen) when user first appears:
   * Only stores theme if user explicitly changed it.
   */
  const syncUserDeviceTheme = async () => {
    try {
      const existing = await storage.getItem(THEME_STORAGE_KEY);
      if (existing === "light" || existing === "dark") {
        setMode(existing as ThemeMode);
      } else {
        // Default mode is strictly light mode
        setMode("light");
      }
    } catch (err) {
      console.warn("Could not sync user device theme", err);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        mode,
        isDark,
        theme,
        setThemeMode: handleSetThemeMode,
        toggleTheme: handleToggleTheme,
        syncUserDeviceTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
