import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { useAuthStore } from "../../store/auth.store";
import { AppHeader } from "../../components/common/AppHeader";
import { useKycStore } from "../../store/kyc.store";
import type { KycState } from "../../types/kyc";
import type { Trip } from "../../types/trip";
import type { DriverWalletData } from "../../services/wallet.service";
import type { DriverAvailabilitySlot } from "../../types/availability";
import type { DriverProfile } from "../../types/profile";
import { getDriverTrips } from "../../services/trip.service";
import { getDriverWallet } from "../../services/wallet.service";
import { getAvailabilitySlots } from "../../services/availability.service";
import { getDriverProfile } from "../../services/profile.service";
import { LockIcon, ShieldCheckIcon } from "../../components/forms/AuthIcons";
import { AlertCircleIcon } from "../../components/profile/ProfileIcons";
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

  const kycState = useKycStore((state) => state.kycState);
  const fetchKycState = useKycStore((state) => state.fetchKycState);

  // Live telemetry state
  const [trips, setTrips] = useState<Trip[]>([]);
  const [walletData, setWalletData] = useState<DriverWalletData | null>(null);
  const [availabilitySlots, setAvailabilitySlots] = useState<DriverAvailabilitySlot[]>([]);
  const [driverProfile, setDriverProfile] = useState<DriverProfile | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Dynamic time-of-day greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  // Fetch all dashboard live telemetry
  const loadDashboardData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const [kycRes, tripsRes, walletRes, slotsRes, profileRes] = await Promise.allSettled([
        fetchKycState(),
        getDriverTrips(),
        getDriverWallet(),
        getAvailabilitySlots(),
        getDriverProfile(),
      ]);

      if (tripsRes.status === "fulfilled" && tripsRes.value?.data) {
        setTrips(tripsRes.value.data);
      }
      if (walletRes.status === "fulfilled" && walletRes.value?.data) {
        setWalletData(walletRes.value.data);
      }
      if (slotsRes.status === "fulfilled" && slotsRes.value) {
        setAvailabilitySlots(slotsRes.value);
      }
      if (profileRes.status === "fulfilled" && profileRes.value?.data) {
        setDriverProfile(profileRes.value.data);
      }
    } catch {
      // Gracefully retain existing state on error
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
    }
  }, [fetchKycState]);

  useEffect(() => {
    loadDashboardData(false);
  }, [loadDashboardData]);

  const handleRefresh = useCallback(() => {
    loadDashboardData(true);
  }, [loadDashboardData]);

  // Active Dispatch Identification: Find ongoing or assigned trip
  const activeTrip = useMemo(() => {
    return (
      trips.find((t) => t.status === "ongoing") ||
      trips.find((t) => t.status === "assigned") ||
      null
    );
  }, [trips]);

  // Today ISO Date string (YYYY-MM-DD)
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Today's completed trips
  const completedTodayTrips = useMemo(() => {
    return trips.filter((t) => {
      const isDone = t.status === "completed" || t.status === "closed";
      if (!isDone) return false;
      const dateStr = t.end_time?.slice(0, 10) || t.updated_at?.slice(0, 10);
      return dateStr === todayIso;
    });
  }, [trips, todayIso]);

  // Today's total earnings calculation
  const todayEarnings = useMemo(() => {
    if (walletData?.transactions && walletData.transactions.length > 0) {
      const todayCredits = walletData.transactions
        .filter((tx) => tx.transaction_type === "credit" && tx.created_at?.slice(0, 10) === todayIso)
        .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
      if (todayCredits > 0) return todayCredits;
    }
    // Fallback: sum of driver shares for completed trips today
    if (completedTodayTrips.length > 0) {
      return completedTodayTrips.reduce((sum, t) => sum + Number(t.driver_share_amount || 0), 0);
    }
    return 0;
  }, [walletData, completedTodayTrips, todayIso]);

  // Shift & Vehicle formatting
  const driverName = driverProfile?.name || user?.name || "Fleet Driver";
  const vehicleClass = useMemo(() => {
    if (driverProfile?.license_types && driverProfile.license_types.length > 0) {
      const type = driverProfile.license_types[0];
      const typeLabel =
        type === "heavy_vehicle"
          ? "Heavy Commercial (HCV)"
          : type === "car"
          ? "Light Commercial (LCV)"
          : type === "three_wheeler"
          ? "3-Wheeler Cargo"
          : "Fleet Vehicle";
      return `${typeLabel} • Kerala Hub`;
    }
    return "Tata Prima 4028.S • Kochi Central";
  }, [driverProfile]);

  const activeShiftBadge = useMemo(() => {
    if (activeTrip?.status === "ongoing") return "ON TRIP";
    if (activeTrip?.status === "assigned") return "DISPATCHED";
    if (availabilitySlots.length > 0) return "ON DUTY";
    return "STANDBY";
  }, [activeTrip, availabilitySlots]);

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
    <View
      style={[
        styles.safeArea,
        { backgroundColor: theme.surface },
      ]}
    >
      {/* 1. Static Navigation Header */}
      <AppHeader />

      {/* Scrollable Dashboard Body with Pull-to-Refresh */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { backgroundColor: theme.background },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[theme.primary]}
            tintColor={theme.primary}
          />
        }
      >
        {/* 2. Driver Greeting Row */}
        <View style={styles.compactGreetingRow}>
          <View style={styles.greetingTextCol}>
            <Text style={[styles.greetingTitle, { color: theme.textPrimary }]}>
              {getGreeting()}, {driverName} 👋
            </Text>
            <View style={styles.vehicleMetaRow}>
              <Text style={[styles.vehicleMetaText, { color: theme.textSecondary }]}>
                {vehicleClass}
              </Text>
            </View>
          </View>

          {/* Dynamic Shift Badge */}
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
              {activeShiftBadge}
            </Text>
          </View>
        </View>

        {/* 3. Conditional Hero Focal Point: Active Dispatch IF active, OR Standby Card, OR KYC Gating Card */}
        {kycState && kycState.status !== "active" ? (
          <View
            style={[
              styles.kycGatingCard,
              {
                backgroundColor: theme.surface,
                borderColor:
                  kycState.status === "rejected"
                    ? theme.danger
                    : kycState.status === "under_review"
                    ? theme.warning
                    : theme.primary,
                shadowColor: isDark ? "#000000" : theme.primary,
              },
            ]}
          >
            {/* Top Badge & Header */}
            <View style={styles.kycTopRow}>
              <View
                style={[
                  styles.kycStatusBadge,
                  {
                    backgroundColor:
                      kycState.status === "rejected"
                        ? isDark ? "rgba(239, 68, 68, 0.2)" : "#FEE2E2"
                        : kycState.status === "under_review"
                        ? isDark ? "rgba(245, 158, 11, 0.2)" : "#FEF3C7"
                        : isDark ? "rgba(79, 70, 229, 0.2)" : "#EEF2FF",
                  },
                ]}
              >
                {kycState.status === "rejected" ? (
                  <AlertCircleIcon color={theme.danger} size={16} />
                ) : kycState.status === "under_review" ? (
                  <ShieldCheckIcon color={theme.warning} size={16} />
                ) : (
                  <LockIcon color={theme.primary} size={16} />
                )}
                <Text
                  style={[
                    styles.kycStatusBadgeText,
                    {
                      color:
                        kycState.status === "rejected"
                          ? theme.danger
                          : kycState.status === "under_review"
                          ? theme.warning
                          : theme.primary,
                    },
                  ]}
                >
                  {kycState.status === "rejected"
                    ? "ACTION REQUIRED: KYC REJECTED"
                    : kycState.status === "under_review"
                    ? "KYC UNDER REVIEW"
                    : "TRIP ASSIGNMENT LOCKED"}
                </Text>
              </View>
            </View>

            {/* Title & Description */}
            <Text style={[styles.kycTitle, { color: theme.textPrimary }]}>
              {kycState.status === "rejected"
                ? "Verification Needs Correction"
                : kycState.status === "under_review"
                ? "Dossier Verification in Progress"
                : "Complete KYC to Unlock Trips"}
            </Text>

            <Text style={[styles.kycSubtitle, { color: theme.textSecondary }]}>
              {kycState.status === "rejected"
                ? kycState.rejection_reason || "Some documents were rejected by dispatch. Please inspect and update your submitted details."
                : kycState.status === "under_review"
                ? "Your 5-step verification documents and selfie are being verified by fleet dispatch. You will be able to accept trip assignments as soon as approval is granted."
                : "You cannot receive or accept trip dispatches until your 5-step KYC verification (Personal details, selfie, licence, ID documents, and nominee) is completed and approved."}
            </Text>

            {/* Action CTA */}
            <Pressable
              onPress={() => router.push("/kyc")}
              style={[
                styles.kycCtaBtn,
                {
                  backgroundColor:
                    kycState.status === "rejected"
                      ? theme.danger
                      : theme.primary,
                },
              ]}
            >
              <Text style={styles.kycCtaBtnText}>
                {kycState.status === "rejected"
                  ? "Fix & Resubmit Documents →"
                  : kycState.status === "under_review"
                  ? "View Submitted KYC Dossier →"
                  : "Complete KYC Verification Process →"}
              </Text>
            </Pressable>
          </View>
        ) : activeTrip ? (
          /* ACTIVE DISPATCH LIVE TRIP CARD (shown when an active trip is assigned or ongoing) */
          <>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Active Dispatch
              </Text>
              <View
                style={[
                  styles.liveStatusPill,
                  {
                    backgroundColor: isDark
                      ? activeTrip.status === "ongoing"
                        ? "rgba(16, 185, 129, 0.18)"
                        : "rgba(79, 70, 229, 0.18)"
                      : activeTrip.status === "ongoing"
                      ? "#ECFDF5"
                      : "#EEF2FF",
                    borderColor: isDark
                      ? activeTrip.status === "ongoing"
                        ? "rgba(16, 185, 129, 0.35)"
                        : "rgba(79, 70, 229, 0.35)"
                      : activeTrip.status === "ongoing"
                      ? "rgba(16, 185, 129, 0.25)"
                      : "rgba(79, 70, 229, 0.25)",
                  },
                ]}
              >
                <View
                  style={[
                    styles.livePulsingDot,
                    {
                      backgroundColor:
                        activeTrip.status === "ongoing" ? "#10B981" : theme.primary,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.liveStatusPillText,
                    {
                      color:
                        activeTrip.status === "ongoing" ? "#059669" : theme.primary,
                    },
                  ]}
                >
                  {activeTrip.status === "ongoing" ? "LIVE TRIP" : "ASSIGNED"}
                </Text>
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
              {/* Trip Header: Code, Status & Cargo Type */}
              <View style={styles.tripHeaderRow}>
                <View style={styles.tripCodeCol}>
                  <View style={styles.tripCodeBadgeRow}>
                    <Text style={[styles.heroTripCode, { color: theme.primary }]}>
                      {activeTrip.trip_number || `#TRP-${activeTrip.id}`}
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
                        {activeTrip.status === "ongoing" ? "In Transit" : "Ready to Start"}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.heroCargoDesc, { color: theme.textSecondary }]}>
                    {activeTrip.order_notes ||
                      activeTrip.notes ||
                      (activeTrip.vehicle_type ? `${activeTrip.vehicle_type} Freight` : "Commercial Freight")}
                  </Text>
                </View>

                {/* Confidential Revenue Split Safe Display (PRD Section 3.1 & 5.4) */}
                <View style={styles.heroFareContainer}>
                  <Text style={[styles.heroFareAmount, { color: theme.textPrimary }]}>
                    🔒 At Closure
                  </Text>
                  <Text style={[styles.heroFareSub, { color: theme.textMuted }]}>
                    Payout Timing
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
                      {activeTrip.pickup_location || "Pickup Hub"}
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
                      {activeTrip.drop_location || "Destination Hub"}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Trip Progress Bar & Telemetry */}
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
                    Distance:{" "}
                    <Text style={styles.telemetryBold}>
                      {activeTrip.estimated_distance_km
                        ? `${activeTrip.estimated_distance_km} km`
                        : "Standard"}
                    </Text>
                  </Text>
                  <Text style={[styles.telemetryMetric, { color: theme.textPrimary }]}>
                    ETA:{" "}
                    <Text style={[styles.telemetryBold, { color: theme.tertiary }]}>
                      {activeTrip.estimated_duration_minutes
                        ? `${activeTrip.estimated_duration_minutes} mins`
                        : activeTrip.status === "ongoing"
                        ? "In Progress"
                        : "Awaiting Departure"}
                    </Text>
                  </Text>
                  <Text style={[styles.telemetryProgressPercent, { color: theme.primary }]}>
                    {activeTrip.status === "ongoing" ? "65% Done" : "10% Ready"}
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
                      {
                        backgroundColor: theme.primary,
                        width: activeTrip.status === "ongoing" ? "65%" : "15%",
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Action Button */}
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
                  {activeTrip.status === "ongoing"
                    ? "Resume Navigation & Open Trip"
                    : "Inspect Dispatch & Start Trip"}
                </Text>
              </Pressable>
            </View>
          </>
        ) : (
          /* STANDBY STATE (shown when driver is fully verified with no active trip) */
          <View
            style={[
              styles.standbyCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                shadowColor: isDark ? "#000000" : "#0F172A",
              },
            ]}
          >
            <View
              style={[
                styles.standbyIconBox,
                {
                  backgroundColor: isDark
                    ? "rgba(79, 70, 229, 0.16)"
                    : "#EEF2FF",
                },
              ]}
            >
              <TripsTruckIcon color={theme.primary} size={28} />
            </View>

            <Text style={[styles.standbyTitle, { color: theme.textPrimary }]}>
              Standby for Fleet Dispatch
            </Text>

            <Text style={[styles.standbySubtitle, { color: theme.textSecondary }]}>
              You are currently online. Enterprise dispatches assigned to you by fleet operations will appear here immediately with zero manual acceptance required.
            </Text>

            <Pressable
              onPress={() => router.push("/(main)/trips")}
              style={({ pressed }) => [
                styles.standbyCtaBtn,
                {
                  backgroundColor: isDark
                    ? "rgba(255, 255, 255, 0.06)"
                    : "#F1F5F9",
                  borderColor: theme.border,
                },
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={[styles.standbyCtaBtnText, { color: theme.primary }]}>
                View Trips History & Roster →
              </Text>
            </Pressable>
          </View>
        )}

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
                {completedTodayTrips.length > 0 ? "+Active" : "Standard"}
              </Text>
            </View>
            <Text style={[styles.compactStatValue, { color: theme.textPrimary }]}>
              ₹{Math.round(todayEarnings).toLocaleString("en-IN")}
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
              <Text
                style={[
                  styles.statTransitText,
                  {
                    color:
                      activeTrip?.status === "ongoing"
                        ? theme.secondary
                        : activeTrip?.status === "assigned"
                        ? theme.primary
                        : theme.tertiary,
                  },
                ]}
              >
                {activeTrip?.status === "ongoing"
                  ? "1 In Transit"
                  : activeTrip?.status === "assigned"
                  ? "1 Assigned"
                  : "Standby"}
              </Text>
            </View>
            <Text style={[styles.compactStatValue, { color: theme.textPrimary }]}>
              {completedTodayTrips.length}
            </Text>
            <Text style={[styles.compactStatLabel, { color: theme.textSecondary }]}>
              Trips Done
            </Text>
          </View>

          {/* Card 3: Duty Hours */}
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
                {availabilitySlots.length > 0 ? "8.0h Shift" : "Flexible"}
              </Text>
            </View>
            <Text style={[styles.compactStatValue, { color: theme.textPrimary }]}>
              {availabilitySlots.length > 0 ? "8.0 h" : "0.0 h"}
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
                  {
                    backgroundColor: theme.secondary,
                    width: availabilitySlots.length > 0 ? "100%" : "0%",
                  },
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

        {/* 5. QUICK ACTIONS */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Quick Actions
          </Text>
        </View>

        <View style={styles.quickActionsGrid}>
          {/* Action 1: Resume / View Trip */}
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
              {activeTrip ? "Active Trip" : "Trips"}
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
              History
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
    </View>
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
  },
  liveStatusPillText: {
    fontSize: 10,
    fontWeight: "800",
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
  tripCodeCol: {
    flex: 1,
    marginRight: 8,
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
    fontSize: 13,
    fontWeight: "700",
  },
  heroFareSub: {
    fontSize: 10,
    marginTop: 1,
  },

  // Standby State Card
  standbyCard: {
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    marginBottom: 20,
    alignItems: "center",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  standbyIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  standbyTitle: {
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 6,
    textAlign: "center",
  },
  standbySubtitle: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginBottom: 14,
    paddingHorizontal: 8,
  },
  standbyCtaBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
  },
  standbyCtaBtnText: {
    fontSize: 12,
    fontWeight: "700",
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

  // KYC Gating Hero Card Styles
  kycGatingCard: {
    borderRadius: 16,
    padding: 20,
    borderWidth: 1.5,
    marginVertical: 10,
    gap: 12,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  kycTopRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  kycStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  kycStatusBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  kycTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  kycSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  kycCtaBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  kycCtaBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
