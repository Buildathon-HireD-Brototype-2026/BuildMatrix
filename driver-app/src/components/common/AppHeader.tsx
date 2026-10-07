import React from "react";
import {
  Image,
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
} from "react-native";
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

  return (
    <View
      style={[
        styles.staticHeaderBar,
        {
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
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 14 : 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    zIndex: 30,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 3,
  },

  dashboardLogoWrapper: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },

  dashboardLogoImage: {
    width: 104,
    height: 36,
  },

  headerActionsGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  themeToggleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },

  iconBtnPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },

  dutyToggle: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1.5,
    gap: 7,
  },

  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  dutyText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
