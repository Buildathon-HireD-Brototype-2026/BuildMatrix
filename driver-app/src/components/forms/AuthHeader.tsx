import React from "react";
import {
  StyleSheet,
  Text,
  View,
  Image,
  Pressable,
  Platform,
  StatusBar,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { ArrowLeftIcon } from "./AuthIcons";
import { SunIcon, MoonIcon } from "../common/DashboardIcons";

interface AuthTopBarProps {
  onBack?: () => void;
}

export const AuthTopBar: React.FC<AuthTopBarProps> = ({ onBack }) => {
  const { theme, isDark, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === "android" ? (StatusBar.currentHeight ?? 24) : 16
  );

  return (
    <View style={[styles.topBarContainer, { paddingTop: topInset + 6 }]}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={10}
          style={({ pressed }) => [
            styles.backButton,
            {
              backgroundColor: isDark ? theme.surfaceElevated : theme.surfaceContainer,
              borderColor: theme.border,
            },
            pressed && { opacity: 0.7 },
          ]}
          accessibilityLabel="Go back"
        >
          <ArrowLeftIcon color={theme.textPrimary} size={15} />
          <Text style={[styles.backText, { color: theme.textPrimary }]}>
            Back
          </Text>
        </Pressable>
      ) : (
        <View style={styles.spacer} />
      )}

      {/* Responsive Theme Mode Toggle Button */}
      <Pressable
        onPress={toggleTheme}
        hitSlop={10}
        style={({ pressed }) => [
          styles.themeToggleBtn,
          {
            backgroundColor: isDark ? theme.surfaceElevated : theme.surfaceContainer,
            borderColor: theme.border,
          },
          pressed && { opacity: 0.75, transform: [{ scale: 0.94 }] },
        ]}
        accessibilityLabel="Toggle Theme Mode"
      >
        {isDark ? (
          <SunIcon color="#FBBF24" size={18} />
        ) : (
          <MoonIcon color={theme.primary} size={18} />
        )}
      </Pressable>
    </View>
  );
};

interface AuthHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  stepNumber?: number; // 1, 2, or 3
  totalSteps?: number; // defaults to 3
  compact?: boolean;
  hideTopActions?: boolean;
}

export const AuthHeader: React.FC<AuthHeaderProps> = ({
  title,
  subtitle,
  onBack,
  stepNumber,
  totalSteps = 3,
  compact = false,
  hideTopActions = false,
}) => {
  const { theme, isDark, toggleTheme } = useTheme();

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      {/* Top Action Row: Back Button & Theme Switcher (rendered when not using standalone AuthTopBar) */}
      {!hideTopActions && (
        <View style={[styles.topActionRow, compact && styles.topActionRowCompact]}>
          {onBack ? (
            <Pressable
              onPress={onBack}
              hitSlop={10}
              style={({ pressed }) => [
                styles.backButton,
                {
                  backgroundColor: isDark ? theme.surfaceElevated : theme.surfaceContainer,
                  borderColor: theme.border,
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <ArrowLeftIcon color={theme.textPrimary} size={15} />
              <Text style={[styles.backText, { color: theme.textPrimary }]}>
                Back
              </Text>
            </Pressable>
          ) : (
            <View style={styles.spacer} />
          )}

          {/* Clean Theme Switcher */}
          <Pressable
            onPress={toggleTheme}
            hitSlop={8}
            style={({ pressed }) => [
              styles.themeToggleBtn,
              {
                backgroundColor: isDark ? theme.surfaceElevated : theme.surfaceContainer,
                borderColor: theme.border,
              },
              pressed && { opacity: 0.75 },
            ]}
            accessibilityLabel="Toggle Theme"
          >
            {isDark ? (
              <SunIcon color="#FBBF24" size={16} />
            ) : (
              <MoonIcon color={theme.primary} size={16} />
            )}
          </Pressable>
        </View>
      )}

      {/* Brand Logo - hidden in compact mode to preserve keyboard space */}
      {!compact && (
        <View style={styles.brandRow}>
          <Image
            source={require("../../../assets/images/hired-logo.png")}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </View>
      )}

      {/* Step Progress Bar (compact) */}
      {stepNumber ? (
        <View style={[styles.stepperContainer, compact && styles.stepperContainerCompact]}>
          <View style={styles.stepBarsRow}>
            {Array.from({ length: totalSteps }).map((_, idx) => {
              const active = idx + 1 <= stepNumber;
              return (
                <View
                  key={idx}
                  style={[
                    styles.stepBarSegment,
                    {
                      backgroundColor: active
                        ? theme.primary
                        : isDark
                        ? "rgba(255, 255, 255, 0.1)"
                        : theme.border,
                    },
                  ]}
                />
              );
            })}
          </View>
          <Text style={[styles.stepText, { color: theme.textMuted }]}>
            Step {stepNumber} of {totalSteps}
          </Text>
        </View>
      ) : null}

      {/* Simple Page Title & Subtitle */}
      <View style={styles.titleBlock}>
        <Text style={[styles.title, { color: theme.textPrimary }, compact && styles.titleCompact]}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: theme.textSecondary }, compact && styles.subtitleCompact]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    marginBottom: 16,
  },
  containerCompact: {
    marginBottom: 6,
  },
  topBarContainer: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 8,
    zIndex: 10,
  },
  topActionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  topActionRowCompact: {
    marginBottom: 6,
  },
  spacer: {
    width: 40,
    height: 40,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  backText: {
    fontSize: 13,
    fontWeight: "600",
  },
  themeToggleBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  brandRow: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  logoImage: {
    width: 114,
    height: 38,
  },
  stepperContainer: {
    width: "100%",
    alignItems: "center",
    marginBottom: 10,
    gap: 6,
  },
  stepperContainerCompact: {
    marginBottom: 6,
  },
  stepBarsRow: {
    flexDirection: "row",
    gap: 6,
    width: 140,
  },
  stepBarSegment: {
    flex: 1,
    height: 3.5,
    borderRadius: 2,
  },
  stepText: {
    fontSize: 11,
    fontWeight: "600",
  },
  titleBlock: {
    alignItems: "center",
    paddingHorizontal: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.4,
    textAlign: "center",
  },
  titleCompact: {
    fontSize: 19,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 2,
  },
  subtitleCompact: {
    fontSize: 12,
    marginTop: 1,
  },
});
