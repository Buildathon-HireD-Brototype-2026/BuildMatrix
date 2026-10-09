export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceContainer: string;
  surfaceVariant: string;
  surfaceDim: string;
  surfaceBright: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  inverseText: string;

  border: string;
  borderLight: string;
  outline: string;
  outlineVariant: string;

  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  primaryDark: string;
  primaryLight: string;

  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;

  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;

  success: string;
  successLight: string;
  successContainer: string;

  warning: string;
  warningLight: string;
  warningContainer: string;

  error: string;
  errorLight: string;
  errorContainer: string;
  danger: string;

  info: string;
  infoLight: string;
  infoContainer: string;

  white: string;
  black: string;
}

export const LIGHT_COLORS: ThemeColors = {
  // Base canvas & surfaces (from Admin Portal Light)
  background: "#F8FAFC",
  surface: "#FFFFFF",
  surfaceElevated: "#F1F5F9",
  surfaceContainer: "#F1F5F9",
  surfaceVariant: "#E2E8F0",
  surfaceDim: "#F1F5F9",
  surfaceBright: "#FFFFFF",

  // Text & foregrounds
  textPrimary: "#0F172A",
  textSecondary: "#475569",
  textMuted: "#94A3B8",
  inverseText: "#F8FAFC",

  // Borders & outlines
  border: "#E2E8F0",
  borderLight: "#F1F5F9",
  outline: "#94A3B8",
  outlineVariant: "#CBD5E1",

  // Primary brand (HireD Indigo)
  primary: "#5055F7",
  onPrimary: "#FFFFFF",
  primaryContainer: "#E0E7FF",
  onPrimaryContainer: "#312E81",
  primaryDark: "#3730A3",
  primaryLight: "#EEF2FF",

  // Secondary telemetry (Cyan / Sky)
  secondary: "#0284C7",
  onSecondary: "#FFFFFF",
  secondaryContainer: "#E0F2FE",
  onSecondaryContainer: "#0369A1",

  // Tertiary status (Emerald / Green)
  tertiary: "#059669",
  onTertiary: "#FFFFFF",
  tertiaryContainer: "#D1FAE5",
  onTertiaryContainer: "#065F46",

  // Status Colors
  success: "#059669",
  successLight: "#D1FAE5",
  successContainer: "#D1FAE5",

  warning: "#D97706",
  warningLight: "#FEF3C7",
  warningContainer: "#FEF3C7",

  error: "#DC2626",
  errorLight: "#FEE2E2",
  errorContainer: "#FEE2E2",
  danger: "#DC2626",

  info: "#0284C7",
  infoLight: "#E0F2FE",
  infoContainer: "#E0F2FE",

  // Fixed basics
  white: "#FFFFFF",
  black: "#000000",
};

export const DARK_COLORS: ThemeColors = {
  // Base canvas & surfaces (from Admin Portal Dark)
  background: "#0B1326",
  surface: "#131B2E",
  surfaceElevated: "#171F33",
  surfaceContainer: "#222A3D",
  surfaceVariant: "#2D3449",
  surfaceDim: "#0B1326",
  surfaceBright: "#31394D",

  // Text & foregrounds
  textPrimary: "#DAE2FD",
  textSecondary: "#C7C4D7",
  textMuted: "#908FA0",
  inverseText: "#283044",

  // Borders & outlines
  border: "rgba(70, 69, 84, 0.4)",
  borderLight: "#2D3449",
  outline: "#908FA0",
  outlineVariant: "#464554",

  // Primary brand (HireD Indigo)
  primary: "#5055F7",
  onPrimary: "#FFFFFF",
  primaryContainer: "#E0E7FF",
  onPrimaryContainer: "#312E81",
  primaryDark: "#3730A3",
  primaryLight: "#EEF2FF",

  // Secondary telemetry (Cyan / Sky)
  secondary: "#8BCEFF",
  onSecondary: "#00344E",
  secondaryContainer: "#004B6F",
  onSecondaryContainer: "#C9E6FF",

  // Tertiary status (Emerald / Green)
  tertiary: "#51DF8E",
  onTertiary: "#00391D",
  tertiaryContainer: "#00522C",
  onTertiaryContainer: "#70FDA7",

  // Status Colors
  success: "#51DF8E",
  successLight: "rgba(81, 223, 142, 0.15)",
  successContainer: "#00522C",

  warning: "#FBBF24",
  warningLight: "rgba(251, 191, 36, 0.15)",
  warningContainer: "rgba(251, 191, 36, 0.15)",

  error: "#FFB4AB",
  errorLight: "rgba(255, 180, 171, 0.15)",
  errorContainer: "#93000A",
  danger: "#FFB4AB",

  info: "#8BCEFF",
  infoLight: "rgba(139, 206, 255, 0.15)",
  infoContainer: "#004B6F",

  // Fixed basics
  white: "#FFFFFF",
  black: "#000000",
};

export const COLORS = LIGHT_COLORS;