import React from "react";
import {
  StyleSheet,
  Text,
  View,
  Image,
  Pressable,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { ArrowLeftIcon } from "./AuthIcons";
import { SunIcon, MoonIcon } from "../common/DashboardIcons";

interface AuthHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  stepNumber?: number; // 1, 2, or 3
  totalSteps?: number; // defaults to 3
  compact?: boolean;
}

export const AuthHeader: React.FC<AuthHeaderProps> = ({
  title,
  subtitle,
  onBack,
  stepNumber,
  totalSteps = 3,
  compact = false,
}) => {
  const { theme, isDark, toggleTheme } = useTheme();

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      {/* Top Action Row: Back Button & Theme Switcher */}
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

      {/* Brand Logo - hidden in compact mode to preserve keyboard space */}
      {!compact && (
        <View style={styles.brandRow}>
          <View
            style={[
              styles.logoCard,
              {
                backgroundColor: isDark ? theme.surfaceElevated : "#FFFFFF",
                borderColor: isDark ? "rgba(255, 255, 255, 0.12)" : theme.border,
              },
            ]}
          >
            <Image
              source={require("../../../assets/images/hired-logo.png")}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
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
    width: 32,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  backText: {
    fontSize: 12,
    fontWeight: "600",
  },
  themeToggleBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  brandRow: {
    alignItems: "center",
    marginBottom: 10,
  },
  logoCard: {
    width: 60,
    height: 60,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  logoImage: {
    width: 38,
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
