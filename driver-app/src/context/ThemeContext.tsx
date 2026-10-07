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
  mode: "system",
  isDark: false,
  theme: LIGHT_COLORS,
  setThemeMode: async () => {},
  toggleTheme: async () => {},
  syncUserDeviceTheme: async () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const deviceColorScheme = useColorScheme();
  const initialSystemScheme = Appearance.getColorScheme() || "light";

  const [mode, setMode] = useState<ThemeMode>("system");
  const [isHydrated, setIsHydrated] = useState(false);

  // Load saved preference or user's stored mobile theme on launch
  useEffect(() => {
    let isMounted = true;
    async function loadSavedTheme() {
      try {
        // 1. Check stored explicit preference
        const saved = await storage.getItem(THEME_STORAGE_KEY);
        if (isMounted && saved && (saved === "system" || saved === "light" || saved === "dark")) {
          setMode(saved as ThemeMode);
          return;
        }

        // 2. If not found, check user profile's device theme from prior login
        const userRaw = await storage.getItem(USER_KEY);
        if (userRaw) {
          try {
            const userObj = JSON.parse(userRaw);
            if (userObj?.device_theme && (userObj.device_theme === "light" || userObj.device_theme === "dark")) {
              if (isMounted) setMode(userObj.device_theme as ThemeMode);
              return;
            }
          } catch {}
        }

        // 3. Fallback: match device's immediate native theme
        if (isMounted) {
          setMode("system");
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
  const activeDeviceScheme = deviceColorScheme || initialSystemScheme;
  const isDark =
    mode === "dark" || (mode === "system" && activeDeviceScheme === "dark");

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
   * Collects mobile default color mode and stores it to user data
   * so the next time on Login screen, the app immediately uses that mode.
   */
  const syncUserDeviceTheme = async () => {
    try {
      const currentNativeScheme = Appearance.getColorScheme() || deviceColorScheme || "light";

      // Check if user already has an explicit preference
      const existing = await storage.getItem(THEME_STORAGE_KEY);
      if (!existing || existing === "system") {
        // Save detected mobile default color
        await storage.setItem(THEME_STORAGE_KEY, currentNativeScheme);
        setMode(currentNativeScheme as ThemeMode);
      }

      // Store in user profile data
      const userRaw = await storage.getItem(USER_KEY);
      if (userRaw) {
        try {
          const userObj = JSON.parse(userRaw);
          userObj.device_theme = currentNativeScheme;
          await storage.setItem(USER_KEY, JSON.stringify(userObj));
        } catch {}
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
