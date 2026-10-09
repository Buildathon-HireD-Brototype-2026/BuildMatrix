import React from "react";
import {
  Image,
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  StatusBar as RNStatusBar,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../hooks/useTheme";
import { useDutyStore } from "../../store/duty.store";
import { SunIcon, MoonIcon } from "./DashboardIcons";

interface AppHeaderProps {
  showDutyToggle?: boolean;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  showDutyToggle = true,
}) => {
  const { theme, isDark, toggleTheme } = useTheme();
  const { isOnline, toggleDuty } = useDutyStore();
  const insets = useSafeAreaInsets();

  const topInset = Platform.OS === "android"
    ? Math.max(insets.top, RNStatusBar.currentHeight || 28)
    : insets.top;

  return (
    <View
      style={[
        styles.staticHeaderBar,
        {
          paddingTop: topInset + 6,
          backgroundColor: theme.surface,
          borderBottomColor: theme.border,
          shadowColor: isDark ? "#000000" : "#0F172A",
        },
      ]}
    >
      {/* Official Brand Logo with Rounded Sides & Border */}
      <View
        style={[
          styles.dashboardLogoWrapper,
          {
            backgroundColor: isDark ? theme.surfaceElevated : "#FFFFFF",
            borderColor: isDark ? "rgba(255, 255, 255, 0.12)" : theme.border,
          },
        ]}
      >
        <Image
          source={require("../../../assets/images/hired-logo.png")}
          style={styles.dashboardLogoImage}
          resizeMode="contain"
        />
      </View>

      {/* Header Action Controls: Sun/Moon Theme Toggle & Duty Status */}
      <View style={styles.headerActionsGroup}>
        {/* Sleek Sun / Moon Theme Toggle */}
        <Pressable
          onPress={toggleTheme}
          style={({ pressed }) => [
            styles.themeToggleBtn,
            {
              backgroundColor: isDark
                ? theme.surfaceElevated
                : "#FFFFFF",
              borderColor: isDark
                ? "rgba(255, 255, 255, 0.14)"
                : theme.border,
              shadowColor: isDark ? "#000000" : "#0F172A",
            },
            pressed && styles.iconBtnPressed,
          ]}
          hitSlop={8}
          accessibilityLabel={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDark ? (
            <SunIcon color="#F59E0B" size={19} />
          ) : (
            <MoonIcon color="#4F46E5" size={18} />
          )}
        </Pressable>

        {/* Duty Online/Offline Pill */}
        {showDutyToggle && (
          <Pressable
            onPress={toggleDuty}
            style={({ pressed }) => [
              styles.dutyToggle,
              {
                backgroundColor: isOnline
                  ? isDark
                    ? "rgba(81, 223, 142, 0.15)"
                    : theme.tertiaryContainer
                  : isDark
                  ? "rgba(144, 143, 160, 0.18)"
                  : theme.surfaceContainer,
                borderColor: isOnline ? theme.tertiary : theme.border,
              },
              pressed && styles.iconBtnPressed,
            ]}
            accessibilityLabel={isOnline ? "Set status to offline" : "Set status to on duty"}
          >
            <View
              style={[
                styles.statusDot,
                { backgroundColor: isOnline ? theme.tertiary : theme.textMuted },
              ]}
            />
            <Text
              style={[
                styles.dutyText,
                { color: isOnline ? theme.tertiary : theme.textMuted },
              ]}
            >
              {isOnline ? "On Duty" : "Offline"}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  staticHeaderBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    zIndex: 30,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 2,
  },

  dashboardLogoWrapper: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  dashboardLogoImage: {
    width: 82,
    height: 26,
  },

  headerActionsGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  themeToggleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  iconBtnPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },

  dutyToggle: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 18,
    borderWidth: 1,
    gap: 6,
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },

  dutyText: {
    fontSize: 12,
    fontWeight: "700",
  },
});
