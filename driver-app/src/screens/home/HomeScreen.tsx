import React, { useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  SafeAreaView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useTheme, type ThemeMode } from "../../hooks/useTheme";
import { useAuthStore } from "../../store/auth.store";

export default function HomeScreen() {
  const router = useRouter();
  const { theme, isDark, mode, setThemeMode, syncUserDeviceTheme } = useTheme();
  const user = useAuthStore((state) => state.user);

  const [isOnline, setIsOnline] = useState(true);

  // When user first appears on dashboard, collect mobile default color and store to user data
  React.useEffect(() => {
    syncUserDeviceTheme();
  }, [syncUserDeviceTheme]);

  const driverName = user?.name || "Driver Partner";

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: theme.background },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Header Card */}
        <View
          style={[
            styles.headerCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          {/* Brand & Status Bar */}
          <View style={styles.brandBar}>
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

            {/* Duty Online/Offline Pill */}
            <Pressable
              onPress={() => setIsOnline(!isOnline)}
              style={[
                styles.dutyToggle,
                {
                  backgroundColor: isOnline
                    ? isDark
                      ? "rgba(81, 223, 142, 0.15)"
                      : theme.tertiaryContainer
                    : isDark
                    ? "rgba(144, 143, 160, 0.2)"
                    : theme.surfaceContainer,
                  borderColor: isOnline ? theme.tertiary : theme.border,
                },
              ]}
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
          </View>

          {/* Greeting Row */}
          <View style={styles.headerTopRow}>
            <View>
              <Text style={[styles.greetingSubtitle, { color: theme.textSecondary }]}>
                {new Date().toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
              </Text>
              <Text style={[styles.driverNameText, { color: theme.textPrimary }]}>
                Hello, {driverName} 👋
              </Text>
            </View>
          </View>

          {/* Quick Theme Switcher Pill in Dashboard Header */}
          <View
            style={[
              styles.themeSwitchContainer,
              {
                backgroundColor: isDark
                  ? theme.surfaceContainer
                  : theme.surfaceElevated,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={[styles.themeLabel, { color: theme.textSecondary }]}>
              Theme:
            </Text>

            <View style={styles.themeButtonsRow}>
              {(["system", "light", "dark"] as ThemeMode[]).map((m) => {
                const isActive = mode === m;
                const labels: Record<ThemeMode, string> = {
                  system: "📱 Auto",
                  light: "☀️ Light",
                  dark: "🌙 Dark",
                };

                return (
                  <Pressable
                    key={m}
                    onPress={() => setThemeMode(m)}
                    style={[
                      styles.themeModeBtn,
                      isActive && {
                        backgroundColor: theme.primary,
                        shadowColor: theme.primary,
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.25,
                        shadowRadius: 4,
                        elevation: 3,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.themeModeText,
                        {
                          color: isActive
                            ? theme.onPrimary
                            : theme.textSecondary,
                          fontWeight: isActive ? "700" : "500",
                        },
                      ]}
                    >
                      {labels[m]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Shift Performance Summary */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Today's Overview
          </Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            Real-time telemetry
          </Text>
        </View>

        <View style={styles.statsGrid}>
          {/* Earnings Card */}
          <View
            style={[
              styles.statCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.statIconBadgeEarnings}>
              <Text style={styles.statEmoji}>₹</Text>
            </View>
            <Text style={[styles.statValue, { color: theme.textPrimary }]}>
              ₹2,850
            </Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
              Earnings
            </Text>
            <View style={styles.statTrendRow}>
              <Text style={[styles.trendText, { color: theme.tertiary }]}>
                +14% vs avg
              </Text>
            </View>
          </View>

          {/* Trips Completed */}
          <View
            style={[
              styles.statCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.statIconBadgeTrips}>
              <Text style={styles.statEmoji}>🚚</Text>
            </View>
            <Text style={[styles.statValue, { color: theme.textPrimary }]}>
              4
            </Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
              Trips Done
            </Text>
            <View style={styles.statTrendRow}>
              <Text style={[styles.trendText, { color: theme.secondary }]}>
                1 In Transit
              </Text>
            </View>
          </View>

          {/* Online Hours */}
          <View
            style={[
              styles.statCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.statIconBadgeHours}>
              <Text style={styles.statEmoji}>⏱️</Text>
            </View>
            <Text style={[styles.statValue, { color: theme.textPrimary }]}>
              5.4 h
            </Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
              Duty Hours
            </Text>
            <View style={styles.statTrendRow}>
              <Text style={[styles.trendText, { color: theme.textSecondary }]}>
                Target: 8h
              </Text>
            </View>
          </View>

          {/* Driver Rating */}
          <View
            style={[
              styles.statCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.statIconBadgeRating}>
              <Text style={styles.statEmoji}>⭐</Text>
            </View>
            <Text style={[styles.statValue, { color: theme.textPrimary }]}>
              4.92
            </Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
              Rating
            </Text>
            <View style={styles.statTrendRow}>
              <Text style={[styles.trendText, { color: theme.warning }]}>
                Top 5% Driver
              </Text>
            </View>
          </View>
        </View>

        {/* Current Active Trip Card */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Active Dispatch
          </Text>
          <View
            style={[
              styles.activeTripBadge,
              {
                backgroundColor: isDark
                  ? "rgba(81, 223, 142, 0.15)"
                  : theme.tertiaryContainer,
              },
            ]}
          >
            <Text style={[styles.activeTripBadgeText, { color: theme.tertiary }]}>
              LIVE TRIP
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.dispatchCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.dispatchHeaderRow}>
            <View>
              <Text style={[styles.tripCode, { color: theme.primary }]}>
                #TRP-4091
              </Text>
              <Text style={[styles.tripCargo, { color: theme.textSecondary }]}>
                Electronics Cargo • 12 Tons
              </Text>
            </View>
            <View style={styles.fareContainer}>
              <Text style={[styles.fareAmount, { color: theme.textPrimary }]}>
                ₹1,450
              </Text>
              <Text style={[styles.fareSubtitle, { color: theme.textSecondary }]}>
                Estimated Fare
              </Text>
            </View>
          </View>

          {/* Route Milestones */}
          <View style={styles.routeContainer}>
            {/* Pickup */}
            <View style={styles.routeStop}>
              <View style={[styles.stopIconCircle, { backgroundColor: theme.primary }]}>
                <View style={styles.innerDot} />
              </View>
              <View style={styles.stopTextContent}>
                <Text style={[styles.stopLabel, { color: theme.textSecondary }]}>
                  PICKUP
                </Text>
                <Text style={[styles.stopAddress, { color: theme.textPrimary }]}>
                  Willingdon Island Terminal, Gate 3
                </Text>
              </View>
            </View>

            {/* Connecting Line */}
            <View
              style={[
                styles.routeLine,
                { backgroundColor: isDark ? theme.border : theme.borderLight },
              ]}
            />

            {/* Drop */}
            <View style={styles.routeStop}>
              <View
                style={[
                  styles.stopIconCircleDrop,
                  { backgroundColor: theme.tertiary },
                ]}
              >
                <View style={styles.innerDot} />
              </View>
              <View style={styles.stopTextContent}>
                <Text style={[styles.stopLabel, { color: theme.textSecondary }]}>
                  DROPOFF
                </Text>
                <Text style={[styles.stopAddress, { color: theme.textPrimary }]}>
                  Infopark Phase 2, Logistics Hub, Kakkanad
                </Text>
              </View>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.dispatchActionRow}>
            <Pressable
              onPress={() => router.push("/(main)/trips")}
              style={[
                styles.primaryActionBtn,
                { backgroundColor: theme.primary },
              ]}
            >
              <Text style={[styles.primaryActionBtnText, { color: theme.onPrimary }]}>
                Open Navigation & Details →
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Quick Operations Navigation */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Quick Operations
          </Text>
        </View>

        <View style={styles.quickOpsRow}>
          <Pressable
            onPress={() => router.push("/(main)/trips")}
            style={[
              styles.quickOpCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={styles.quickOpIcon}>🗺️</Text>
            <Text style={[styles.quickOpTitle, { color: theme.textPrimary }]}>
              All Trips
            </Text>
            <Text style={[styles.quickOpDesc, { color: theme.textSecondary }]}>
              History & Active
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/(main)/wallet")}
            style={[
              styles.quickOpCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={styles.quickOpIcon}>💳</Text>
            <Text style={[styles.quickOpTitle, { color: theme.textPrimary }]}>
              Driver Wallet
            </Text>
            <Text style={[styles.quickOpDesc, { color: theme.textSecondary }]}>
              Balance & Payout
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/(main)/profile")}
            style={[
              styles.quickOpCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={styles.quickOpIcon}>⚙️</Text>
            <Text style={[styles.quickOpTitle, { color: theme.textPrimary }]}>
              Settings
            </Text>
            <Text style={[styles.quickOpDesc, { color: theme.textSecondary }]}>
              Theme & Profile
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 36 : 16,
    paddingBottom: 40,
  },
  headerCard: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  brandBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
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
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  greetingSubtitle: {
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  driverNameText: {
    fontSize: 22,
    fontWeight: "800",
  },
  dutyToggle: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 24,
    borderWidth: 1,
    gap: 6,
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
  themeSwitchContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  themeLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  themeButtonsRow: {
    flexDirection: "row",
    gap: 6,
  },
  themeModeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  themeModeText: {
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  sectionSubtitle: {
    fontSize: 12,
    fontWeight: "500",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: "46%",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  statIconBadgeEarnings: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(5, 150, 105, 0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  statIconBadgeTrips: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(2, 132, 199, 0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  statIconBadgeHours: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(79, 70, 229, 0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  statIconBadgeRating: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(217, 119, 6, 0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  statEmoji: {
    fontSize: 16,
    fontWeight: "700",
  },
  statValue: {
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  statTrendRow: {
    marginTop: 6,
  },
  trendText: {
    fontSize: 11,
    fontWeight: "700",
  },
  activeTripBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeTripBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  dispatchCard: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    marginBottom: 26,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  dispatchHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  tripCode: {
    fontSize: 18,
    fontWeight: "800",
  },
  tripCargo: {
    fontSize: 13,
    fontWeight: "500",
    marginTop: 2,
  },
  fareContainer: {
    alignItems: "flex-end",
  },
  fareAmount: {
    fontSize: 20,
    fontWeight: "800",
  },
  fareSubtitle: {
    fontSize: 11,
    fontWeight: "500",
  },
  routeContainer: {
    marginBottom: 20,
  },
  routeStop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stopIconCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  stopIconCircleDrop: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  innerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FFFFFF",
  },
  stopTextContent: {
    flex: 1,
  },
  stopLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  stopAddress: {
    fontSize: 14,
    fontWeight: "600",
    marginTop: 1,
  },
  routeLine: {
    width: 2,
    height: 24,
    marginLeft: 9,
    marginVertical: 4,
  },
  dispatchActionRow: {
    marginTop: 4,
  },
  primaryActionBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryActionBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  quickOpsRow: {
    flexDirection: "row",
    gap: 12,
  },
  quickOpCard: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    alignItems: "center",
    textAlign: "center",
  },
  quickOpIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  quickOpTitle: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 2,
  },
  quickOpDesc: {
    fontSize: 11,
    fontWeight: "500",
  },
});