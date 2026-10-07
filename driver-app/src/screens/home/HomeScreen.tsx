import React from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  SafeAreaView,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { useAuthStore } from "../../store/auth.store";
import { AppHeader } from "../../components/common/AppHeader";
import {
  EarningsIcon,
  TripsTruckIcon,
  DutyHoursIcon,
  RatingStarIcon,
  RouteArrowIcon,
  SupportIcon,
  ResumePlayIcon,
} from "../../components/common/DashboardIcons";

export default function HomeScreen() {
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const user = useAuthStore((state) => state.user);

  // Dynamic time-of-day greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  const driverName = user?.name || "Driver 1";

  const handleSupportPress = () => {
    Alert.alert(
      "HireD Fleet Support",
      "Connect with 24/7 Dispatch Control Room?\n\nDirect Hotline: +91 484 290 8800",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Call Dispatch", onPress: () => {} },
      ]
    );
  };

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: theme.surface },
      ]}
    >
      {/* 1. Compact Static Navigation Header (Pinned at Top: 58-64px) */}
      <AppHeader />

      {/* Scrollable Dashboard Body */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { backgroundColor: theme.background },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 2. Compact Driver Greeting Row (Significantly reduced vertical space) */}
        <View style={styles.compactGreetingRow}>
          <View style={styles.greetingTextCol}>
            <Text style={[styles.greetingTitle, { color: theme.textPrimary }]}>
              {getGreeting()}, {driverName} 👋
            </Text>
            <View style={styles.vehicleMetaRow}>
              <Text style={[styles.vehicleMetaText, { color: theme.textSecondary }]}>
                Tata Prima 4028.S • Kochi Central
              </Text>
            </View>
          </View>

          {/* Subtle Shift Badge */}
          <View
            style={[
              styles.shiftBadge,
              {
                backgroundColor: isDark
                  ? "rgba(79, 70, 229, 0.18)"
                  : "rgba(79, 70, 229, 0.08)",
                borderColor: isDark
                  ? "rgba(129, 140, 248, 0.3)"
                  : "rgba(79, 70, 229, 0.2)",
              },
            ]}
          >
            <Text style={[styles.shiftBadgeText, { color: theme.primary }]}>
              LOGISTICS SHIFT
            </Text>
          </View>
        </View>

        {/* 3. Highest Priority Focal Point: ACTIVE DISPATCH / LIVE TRIP HERO CARD */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Active Dispatch
          </Text>
          <View
            style={[
              styles.liveStatusPill,
              {
                backgroundColor: isDark
                  ? "rgba(16, 185, 129, 0.18)"
                  : "#ECFDF5",
                borderColor: isDark
                  ? "rgba(16, 185, 129, 0.35)"
                  : "rgba(16, 185, 129, 0.25)",
              },
            ]}
          >
            <View style={styles.livePulsingDot} />
            <Text style={styles.liveStatusPillText}>LIVE TRIP</Text>
          </View>
        </View>

        <View
          style={[
            styles.heroTripCard,
            {
              backgroundColor: theme.surface,
              borderColor: isDark
                ? "rgba(79, 70, 229, 0.35)"
                : "rgba(79, 70, 229, 0.2)",
              shadowColor: isDark ? "#000000" : "#4F46E5",
            },
          ]}
        >
          {/* Trip Header: Code, Fare & Cargo Type */}
          <View style={styles.tripHeaderRow}>
            <View>
              <View style={styles.tripCodeBadgeRow}>
                <Text style={[styles.heroTripCode, { color: theme.primary }]}>
                  #TRP-4091
                </Text>
                <View
                  style={[
                    styles.transitPill,
                    {
                      backgroundColor: isDark
                        ? "rgba(2, 132, 199, 0.18)"
                        : "#E0F2FE",
                    },
                  ]}
                >
                  <Text style={[styles.transitPillText, { color: theme.secondary }]}>
                    In Transit
                  </Text>
                </View>
              </View>
              <Text style={[styles.heroCargoDesc, { color: theme.textSecondary }]}>
                Electronics Cargo • 12 Tons • Insured
              </Text>
            </View>

            <View style={styles.heroFareContainer}>
              <Text style={[styles.heroFareAmount, { color: theme.textPrimary }]}>
                ₹1,450
              </Text>
              <Text style={[styles.heroFareSub, { color: theme.textMuted }]}>
                Estimated Fare
              </Text>
            </View>
          </View>

          {/* Route Milestones */}
          <View style={styles.routeBox}>
            {/* Pickup */}
            <View style={styles.routeItem}>
              <View style={[styles.stopCirclePickup, { backgroundColor: theme.primary }]}>
                <View style={styles.stopInnerDot} />
              </View>
              <View style={styles.routeTextCol}>
                <Text style={[styles.stopMetaLabel, { color: theme.textMuted }]}>
                  PICKUP LOCATION
                </Text>
                <Text style={[styles.stopAddressText, { color: theme.textPrimary }]}>
                  Willingdon Island Terminal, Gate 3
                </Text>
              </View>
            </View>

            {/* Connecting Track */}
            <View
              style={[
                styles.routeConnectorLine,
                { backgroundColor: isDark ? theme.border : theme.borderLight },
              ]}
            />

            {/* Destination */}
            <View style={styles.routeItem}>
              <View style={[styles.stopCircleDropoff, { backgroundColor: theme.tertiary }]}>
                <View style={styles.stopInnerDot} />
              </View>
              <View style={styles.routeTextCol}>
                <Text style={[styles.stopMetaLabel, { color: theme.textMuted }]}>
                  DESTINATION
                </Text>
                <Text style={[styles.stopAddressText, { color: theme.textPrimary }]}>
                  Infopark Phase 2, Logistics Hub, Kakkanad
                </Text>
              </View>
            </View>
          </View>

          {/* Trip Progress Bar & Distance / ETA Telemetry */}
          <View
            style={[
              styles.telemetryContainer,
              {
                backgroundColor: isDark
                  ? "rgba(255, 255, 255, 0.04)"
                  : "rgba(15, 23, 42, 0.03)",
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.telemetryTopRow}>
              <Text style={[styles.telemetryMetric, { color: theme.textPrimary }]}>
                Distance: <Text style={styles.telemetryBold}>18.4 km</Text>
              </Text>
              <Text style={[styles.telemetryMetric, { color: theme.textPrimary }]}>
                ETA: <Text style={[styles.telemetryBold, { color: theme.tertiary }]}>32 mins</Text>
              </Text>
              <Text style={[styles.telemetryProgressPercent, { color: theme.primary }]}>
                65% Done
              </Text>
            </View>

            {/* Progress Bar Track */}
            <View
              style={[
                styles.progressTrack,
                {
                  backgroundColor: isDark
                    ? "rgba(255, 255, 255, 0.08)"
                    : "#E2E8F0",
                },
              ]}
            >
              <View
                style={[
                  styles.progressBarFill,
                  { backgroundColor: theme.primary, width: "65%" },
                ]}
              />
            </View>
          </View>

          {/* Prominent Action Button for Driver Usability */}
          <Pressable
            onPress={() => router.push("/(main)/trips")}
            style={({ pressed }) => [
              styles.heroViewTripBtn,
              { backgroundColor: theme.primary },
              pressed && styles.btnPressed,
            ]}
          >
            <RouteArrowIcon color="#FFFFFF" size={16} />
            <Text style={styles.heroViewTripBtnText}>
              Start Navigation & View Trip
            </Text>
          </Pressable>
        </View>

        {/* 4. TODAY'S SUMMARY (Compact 2x2 Statistics) */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Today's Summary
          </Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            Real-time telemetry
          </Text>
        </View>

        <View style={styles.compactStatsGrid}>
          {/* Card 1: Today's Earnings */}
          <View
            style={[
              styles.compactStatCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                shadowColor: isDark ? "#000000" : "#0F172A",
              },
            ]}
          >
            <View style={styles.statTopRow}>
              <View
                style={[
                  styles.miniStatIconBadge,
                  {
                    backgroundColor: isDark
                      ? "rgba(5, 150, 105, 0.16)"
                      : "#ECFDF5",
                  },
                ]}
              >
                <EarningsIcon color={theme.tertiary} size={16} />
              </View>
              <Text style={[styles.statTrendGreen, { color: theme.tertiary }]}>
                +14% vs avg
              </Text>
            </View>
            <Text style={[styles.compactStatValue, { color: theme.textPrimary }]}>
              ₹2,850
            </Text>
            <Text style={[styles.compactStatLabel, { color: theme.textSecondary }]}>
              Today's Earnings
            </Text>
          </View>

          {/* Card 2: Trips Done */}
          <View
            style={[
              styles.compactStatCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                shadowColor: isDark ? "#000000" : "#0F172A",
              },
            ]}
          >
            <View style={styles.statTopRow}>
              <View
                style={[
                  styles.miniStatIconBadge,
                  {
                    backgroundColor: isDark
                      ? "rgba(79, 70, 229, 0.16)"
                      : "#EEF2FF",
                  },
                ]}
              >
                <TripsTruckIcon color={theme.primary} size={16} />
              </View>
              <Text style={[styles.statTransitText, { color: theme.secondary }]}>
                1 In Transit
              </Text>
            </View>
            <Text style={[styles.compactStatValue, { color: theme.textPrimary }]}>
              4
            </Text>
            <Text style={[styles.compactStatLabel, { color: theme.textSecondary }]}>
              Trips Done
            </Text>
          </View>

          {/* Card 3: Duty Hours with Small Progress Bar */}
          <View
            style={[
              styles.compactStatCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                shadowColor: isDark ? "#000000" : "#0F172A",
              },
            ]}
          >
            <View style={styles.statTopRow}>
              <View
                style={[
                  styles.miniStatIconBadge,
                  {
                    backgroundColor: isDark
                      ? "rgba(2, 132, 199, 0.16)"
                      : "#E0F2FE",
                  },
                ]}
              >
                <DutyHoursIcon color={theme.secondary} size={16} />
              </View>
              <Text style={[styles.dutyRatioText, { color: theme.textSecondary }]}>
                5.4h / 8h
              </Text>
            </View>
            <Text style={[styles.compactStatValue, { color: theme.textPrimary }]}>
              5.4 h
            </Text>
            <Text style={[styles.compactStatLabel, { color: theme.textSecondary }]}>
              Duty Hours
            </Text>
            {/* Small Progress Bar */}
            <View
              style={[
                styles.miniProgressTrack,
                {
                  backgroundColor: isDark
                    ? "rgba(255, 255, 255, 0.08)"
                    : "#E2E8F0",
                },
              ]}
            >
              <View
                style={[
                  styles.miniProgressFill,
                  { backgroundColor: theme.secondary, width: "67.5%" },
                ]}
              />
            </View>
          </View>

          {/* Card 4: Driver Rating */}
          <View
            style={[
              styles.compactStatCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                shadowColor: isDark ? "#000000" : "#0F172A",
              },
            ]}
          >
            <View style={styles.statTopRow}>
              <View
                style={[
                  styles.miniStatIconBadge,
                  {
                    backgroundColor: isDark
                      ? "rgba(217, 119, 6, 0.16)"
                      : "#FEF3C7",
                  },
                ]}
              >
                <RatingStarIcon color={theme.warning} size={16} />
              </View>
              <Text style={[styles.ratingTierText, { color: theme.warning }]}>
                Top 5% Partner
              </Text>
            </View>
            <Text style={[styles.compactStatValue, { color: theme.textPrimary }]}>
              4.92 ★
            </Text>
            <Text style={[styles.compactStatLabel, { color: theme.textSecondary }]}>
              Driver Rating
            </Text>
          </View>
        </View>

        {/* 5. QUICK ACTIONS (Compact 4-column Action Chips) */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Quick Actions
          </Text>
        </View>

        <View style={styles.quickActionsGrid}>
          {/* Action 1: Resume Trip */}
          <Pressable
            onPress={() => router.push("/(main)/trips")}
            style={({ pressed }) => [
              styles.quickActionTile,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
              pressed && styles.btnPressed,
            ]}
          >
            <View
              style={[
                styles.quickActionIconBox,
                {
                  backgroundColor: isDark
                    ? "rgba(79, 70, 229, 0.18)"
                    : "#EEF2FF",
                },
              ]}
            >
              <ResumePlayIcon color={theme.primary} size={18} />
            </View>
            <Text style={[styles.quickActionLabel, { color: theme.textPrimary }]}>
              Resume Trip
            </Text>
          </Pressable>

          {/* Action 2: All Trips */}
          <Pressable
            onPress={() => router.push("/(main)/trips")}
            style={({ pressed }) => [
              styles.quickActionTile,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
              pressed && styles.btnPressed,
            ]}
          >
            <View
              style={[
                styles.quickActionIconBox,
                {
                  backgroundColor: isDark
                    ? "rgba(2, 132, 199, 0.18)"
                    : "#E0F2FE",
                },
              ]}
            >
              <TripsTruckIcon color={theme.secondary} size={18} />
            </View>
            <Text style={[styles.quickActionLabel, { color: theme.textPrimary }]}>
              Trips
            </Text>
          </Pressable>

          {/* Action 3: Earnings / Wallet */}
          <Pressable
            onPress={() => router.push("/(main)/wallet")}
            style={({ pressed }) => [
              styles.quickActionTile,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
              pressed && styles.btnPressed,
            ]}
          >
            <View
              style={[
                styles.quickActionIconBox,
                {
                  backgroundColor: isDark
                    ? "rgba(5, 150, 105, 0.18)"
                    : "#ECFDF5",
                },
              ]}
            >
              <EarningsIcon color={theme.tertiary} size={18} />
            </View>
            <Text style={[styles.quickActionLabel, { color: theme.textPrimary }]}>
              Earnings
            </Text>
          </Pressable>

          {/* Action 4: Fleet Support */}
          <Pressable
            onPress={handleSupportPress}
            style={({ pressed }) => [
              styles.quickActionTile,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
              pressed && styles.btnPressed,
            ]}
          >
            <View
              style={[
                styles.quickActionIconBox,
                {
                  backgroundColor: isDark
                    ? "rgba(217, 119, 6, 0.18)"
                    : "#FEF3C7",
                },
              ]}
            >
              <SupportIcon color={theme.warning} size={18} />
            </View>
            <Text style={[styles.quickActionLabel, { color: theme.textPrimary }]}>
              Support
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
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 36,
  },

  // 2. Compact Driver Greeting Row
  compactGreetingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingHorizontal: 2,
  },
  greetingTextCol: {
    flex: 1,
    marginRight: 12,
  },
  greetingTitle: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  vehicleMetaRow: {
    marginTop: 2,
  },
  vehicleMetaText: {
    fontSize: 12,
    fontWeight: "500",
  },
  shiftBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  shiftBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4,
  },

  // Section Headers
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 11,
    fontWeight: "500",
  },

  // 3. Hero Active Dispatch Card
  liveStatusPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    gap: 5,
  },
  livePulsingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10B981",
  },
  liveStatusPillText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#059669",
    letterSpacing: 0.5,
  },

  heroTripCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    marginBottom: 20,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  tripHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14,
  },
  tripCodeBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  heroTripCode: {
    fontSize: 17,
    fontWeight: "800",
  },
  transitPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  transitPillText: {
    fontSize: 10,
    fontWeight: "700",
  },
  heroCargoDesc: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: "500",
  },
  heroFareContainer: {
    alignItems: "flex-end",
  },
  heroFareAmount: {
    fontSize: 18,
    fontWeight: "800",
  },
  heroFareSub: {
    fontSize: 10,
    marginTop: 1,
  },

  // Route Timeline
  routeBox: {
    marginBottom: 14,
  },
  routeItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  stopCirclePickup: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  stopCircleDropoff: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  stopInnerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FFFFFF",
  },
  routeTextCol: {
    flex: 1,
  },
  stopMetaLabel: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  stopAddressText: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 1,
  },
  routeConnectorLine: {
    width: 2,
    height: 14,
    marginLeft: 8,
    marginVertical: 2,
  },

  // Telemetry & Progress Indicator
  telemetryContainer: {
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    marginBottom: 14,
  },
  telemetryTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  telemetryMetric: {
    fontSize: 11,
    fontWeight: "500",
  },
  telemetryBold: {
    fontWeight: "700",
  },
  telemetryProgressPercent: {
    fontSize: 11,
    fontWeight: "800",
  },
  progressTrack: {
    height: 5,
    borderRadius: 2.5,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 2.5,
  },

  heroViewTripBtn: {
    height: 46,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  heroViewTripBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  // 4. Compact 2x2 Statistics Grid
  compactStatsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 20,
  },
  compactStatCard: {
    flex: 1,
    minWidth: "47%",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  statTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  miniStatIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  statTrendGreen: {
    fontSize: 10,
    fontWeight: "700",
  },
  statTransitText: {
    fontSize: 10,
    fontWeight: "700",
  },
  dutyRatioText: {
    fontSize: 10,
    fontWeight: "600",
  },
  ratingTierText: {
    fontSize: 10,
    fontWeight: "700",
  },
  compactStatValue: {
    fontSize: 19,
    fontWeight: "800",
    marginBottom: 1,
    letterSpacing: -0.3,
  },
  compactStatLabel: {
    fontSize: 11,
    fontWeight: "500",
  },
  miniProgressTrack: {
    height: 3.5,
    borderRadius: 2,
    marginTop: 6,
    overflow: "hidden",
  },
  miniProgressFill: {
    height: "100%",
    borderRadius: 2,
  },

  // 5. Quick Actions (Compact 4 Tiles)
  quickActionsGrid: {
    flexDirection: "row",
    gap: 8,
  },
  quickActionTile: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  quickActionLabel: {
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },

  btnPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
});