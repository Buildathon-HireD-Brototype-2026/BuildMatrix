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
import { useTheme } from "../../hooks/useTheme";
import { useAuthStore } from "../../store/auth.store";
import {
  SunIcon,
  MoonIcon,
  EarningsIcon,
  TripsTruckIcon,
  DutyHoursIcon,
  RatingStarIcon,
  RouteArrowIcon,
} from "../../components/common/DashboardIcons";

export default function HomeScreen() {
  const router = useRouter();
  const { theme, isDark, toggleTheme, syncUserDeviceTheme } = useTheme();
  const user = useAuthStore((state) => state.user);

  const [isOnline, setIsOnline] = useState(true);

  // Sync user device theme once on initial mount
  React.useEffect(() => {
    syncUserDeviceTheme();
  }, [syncUserDeviceTheme]);

  const driverName = user?.name || "Driver Partner";

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: theme.surface },
      ]}
    >
      {/* Static Top Header Bar (Pinned & Fixed at Top) */}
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
          <Pressable
            onPress={() => setIsOnline(!isOnline)}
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
      </View>

      {/* Scrollable Dashboard Body */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { backgroundColor: theme.background },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Spacious, Proper Welcome Card (Uncongested) */}
        <View
          style={[
            styles.welcomeCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              shadowColor: isDark ? "#000000" : "#0F172A",
            },
          ]}
        >
          <View style={styles.welcomeHeaderRow}>
            <Text style={[styles.dateText, { color: theme.textMuted }]}>
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </Text>
            <View
              style={[
                styles.shiftPill,
                {
                  backgroundColor: isDark
                    ? "rgba(79, 70, 229, 0.18)"
                    : theme.primaryLight,
                },
              ]}
            >
              <Text style={[styles.shiftPillText, { color: theme.primary }]}>
                LOGISTICS SHIFT
              </Text>
            </View>
          </View>

          <Text style={[styles.driverGreeting, { color: theme.textPrimary }]}>
            Hello, {driverName} 👋
          </Text>

          <View style={styles.vehicleInfoRow}>
            <Text style={[styles.vehicleInfoText, { color: theme.textSecondary }]}>
              Vehicle: Tata Prima 4028.S • Assigned Hub: Kochi Central
            </Text>
          </View>
        </View>

        {/* Shift Performance Summary Header */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Today's Overview
          </Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            Real-time telemetry
          </Text>
        </View>

        {/* Statistics Grid with Vector SVG Icons */}
        <View style={styles.statsGrid}>
          {/* Earnings Card */}
          <View
            style={[
              styles.statCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                shadowColor: isDark ? "#000000" : "#0F172A",
              },
            ]}
          >
            <View
              style={[
                styles.statIconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(5, 150, 105, 0.16)"
                    : "#ECFDF5",
                },
              ]}
            >
              <EarningsIcon color={theme.tertiary} size={20} />
            </View>
            <Text style={[styles.statValue, { color: theme.textPrimary }]}>
              ₹2,850
            </Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
              Today's Earnings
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
                shadowColor: isDark ? "#000000" : "#0F172A",
              },
            ]}
          >
            <View
              style={[
                styles.statIconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(79, 70, 229, 0.16)"
                    : "#EEF2FF",
                },
              ]}
            >
              <TripsTruckIcon color={theme.primary} size={20} />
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
                shadowColor: isDark ? "#000000" : "#0F172A",
              },
            ]}
          >
            <View
              style={[
                styles.statIconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(2, 132, 199, 0.16)"
                    : "#E0F2FE",
                },
              ]}
            >
              <DutyHoursIcon color={theme.secondary} size={20} />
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
                shadowColor: isDark ? "#000000" : "#0F172A",
              },
            ]}
          >
            <View
              style={[
                styles.statIconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(217, 119, 6, 0.16)"
                    : "#FEF3C7",
                },
              ]}
            >
              <RatingStarIcon color={theme.warning} size={20} />
            </View>
            <Text style={[styles.statValue, { color: theme.textPrimary }]}>
              4.92
            </Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
              Driver Rating
            </Text>
            <View style={styles.statTrendRow}>
              <Text style={[styles.trendText, { color: theme.warning }]}>
                Top 5% Partner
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
              shadowColor: isDark ? "#000000" : "#0F172A",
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

          {/* Action CTA Button */}
          <View style={styles.dispatchActionRow}>
            <Pressable
              onPress={() => router.push("/(main)/trips")}
              style={({ pressed }) => [
                styles.primaryActionBtn,
                { backgroundColor: theme.primary },
                pressed && styles.actionBtnPressed,
              ]}
            >
              <RouteArrowIcon color="#FFFFFF" size={16} />
              <Text style={[styles.primaryActionBtnText, { color: theme.onPrimary }]}>
                Open Navigation & Details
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
            style={({ pressed }) => [
              styles.quickOpCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
              pressed && styles.quickOpCardPressed,
            ]}
          >
            <View
              style={[
                styles.quickOpIconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(79, 70, 229, 0.16)"
                    : "#EEF2FF",
                },
              ]}
            >
              <TripsTruckIcon color={theme.primary} size={18} />
            </View>
            <Text style={[styles.quickOpTitle, { color: theme.textPrimary }]}>
              All Trips
            </Text>
            <Text style={[styles.quickOpDesc, { color: theme.textSecondary }]}>
              History & Active
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/(main)/wallet")}
            style={({ pressed }) => [
              styles.quickOpCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
              pressed && styles.quickOpCardPressed,
            ]}
          >
            <View
              style={[
                styles.quickOpIconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(5, 150, 105, 0.16)"
                    : "#ECFDF5",
                },
              ]}
            >
              <EarningsIcon color={theme.tertiary} size={18} />
            </View>
            <Text style={[styles.quickOpTitle, { color: theme.textPrimary }]}>
              Driver Wallet
            </Text>
            <Text style={[styles.quickOpDesc, { color: theme.textSecondary }]}>
              Balance & Payout
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/(main)/profile")}
            style={({ pressed }) => [
              styles.quickOpCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
              pressed && styles.quickOpCardPressed,
            ]}
          >
            <View
              style={[
                styles.quickOpIconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(2, 132, 199, 0.16)"
                    : "#E0F2FE",
                },
              ]}
            >
              <DutyHoursIcon color={theme.secondary} size={18} />
            </View>
            <Text style={[styles.quickOpTitle, { color: theme.textPrimary }]}>
              Settings
            </Text>
            <Text style={[styles.quickOpDesc, { color: theme.textSecondary }]}>
              Profile & Security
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
    paddingTop: 18,
    paddingBottom: 40,
  },

  // Static Top Header Bar (Fixed & Pinned)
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

  // Spacious Welcome Card
  welcomeCard: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    marginBottom: 24,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },

  welcomeHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },

  dateText: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  shiftPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },

  shiftPillText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  driverGreeting: {
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 6,
  },

  vehicleInfoRow: {
    marginTop: 2,
  },

  vehicleInfoText: {
    fontSize: 13,
    fontWeight: "500",
  },

  // Sections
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

  // Stats Grid
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: "46%",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  statIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  statValue: {
    fontSize: 21,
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

  // Active Dispatch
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
    marginTop: 3,
  },
  fareContainer: {
    alignItems: "flex-end",
  },
  fareAmount: {
    fontSize: 18,
    fontWeight: "800",
  },
  fareSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },

  routeContainer: {
    marginBottom: 20,
  },
  routeStop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  stopIconCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  stopIconCircleDrop: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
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
    marginTop: 2,
  },
  routeLine: {
    width: 2,
    height: 22,
    marginLeft: 9,
    marginVertical: 4,
  },

  dispatchActionRow: {
    marginTop: 6,
  },
  primaryActionBtn: {
    height: 48,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  actionBtnPressed: {
    opacity: 0.88,
  },
  primaryActionBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },

  // Quick Operations
  quickOpsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  quickOpCard: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    alignItems: "flex-start",
  },
  quickOpCardPressed: {
    opacity: 0.85,
  },
  quickOpIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  quickOpTitle: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 2,
  },
  quickOpDesc: {
    fontSize: 11,
  },
});