import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  RefreshControl,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { AppHeader } from "../../components/common/AppHeader";
import { TripsTruckIcon } from "../../components/common/DashboardIcons";
import {
  BuildingIcon,
  WalletPayoutIcon,
  ChevronRightIcon,
  CalendarClockIcon,
} from "../../components/trip/TripIcons";
import { VerificationStatusGate } from "../../components/common/VerificationStatusGate";
import { getKycState } from "../../services/kyc.service";
import { getDriverTrips } from "../../services/trip.service";
import type { KycState } from "../../types/kyc";
import type { Trip, TripStatus } from "../../types/trip";

type FilterKey = "all" | "ongoing" | "assigned" | "completed";

export default function TripsScreen() {
  const router = useRouter();
  const { theme, isDark } = useTheme();

  const [kycState, setKycState] = useState<KycState | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<FilterKey>("all");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      // 1. Fetch KYC Verification status
      const kycRes = await getKycState();
      if (kycRes && kycRes.data) {
        setKycState(kycRes.data);
      }

      // 2. Fetch driver's dynamic assigned trips (DRV-201)
      if (kycRes?.data?.status === "active") {
        const tripsRes = await getDriverTrips();
        if (tripsRes && Array.isArray(tripsRes.data)) {
          setTrips(tripsRes.data);
        }
      }
    } catch (err: any) {
      console.warn("Failed to fetch trips or KYC state:", err);
      setError(
        err?.response?.data?.message ||
          "Could not retrieve assigned trips. Please pull to refresh."
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const isVerifiedActive = kycState?.status === "active";

  const formatTripDate = (trip: Trip) => {
    if (trip.requested_date || trip.requested_time) {
      return [trip.requested_date, trip.requested_time]
        .filter(Boolean)
        .join(" at ");
    }
    if (trip.scheduled_at) {
      try {
        const d = new Date(trip.scheduled_at);
        return d.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        });
      } catch {
        return String(trip.scheduled_at);
      }
    }
    if (trip.created_at) {
      try {
        const d = new Date(trip.created_at);
        return d.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        });
      } catch {
        return String(trip.created_at);
      }
    }
    return "Scheduled Dispatch";
  };

  const getStatusBadge = (status: TripStatus | string) => {
    switch (status) {
      case "assigned":
        return {
          label: "ASSIGNED",
          color: theme.primary,
          bg: isDark ? "rgba(79, 70, 229, 0.2)" : "#EEF2FF",
        };
      case "ongoing":
        return {
          label: "ONGOING",
          color: theme.secondary,
          bg: isDark ? "rgba(2, 132, 199, 0.2)" : "#E0F2FE",
        };
      case "completed":
        return {
          label: "COMPLETED",
          color: theme.tertiary,
          bg: isDark ? "rgba(16, 185, 129, 0.2)" : "#DCFCE7",
        };
      case "cancelled":
        return {
          label: "CANCELLED",
          color: theme.danger,
          bg: isDark ? "rgba(239, 68, 68, 0.2)" : "#FEE2E2",
        };
      default:
        return {
          label: String(status).toUpperCase(),
          color: theme.textMuted,
          bg: isDark ? "rgba(100, 116, 139, 0.2)" : "#F1F5F9",
        };
    }
  };

  return (
    <View style={[styles.safeArea, { backgroundColor: theme.surface }]}>
      {/* Unified Static Header (Branding & Global Controls) */}
      <AppHeader />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { backgroundColor: theme.background },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchData(true)}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {/* Page Title Section */}
        <View style={styles.headerRow}>
          <View style={styles.titleWithIcon}>
            <View
              style={[
                styles.titleIconBadge,
                {
                  backgroundColor: isDark
                    ? "rgba(79, 70, 229, 0.18)"
                    : "#EEF2FF",
                },
              ]}
            >
              <TripsTruckIcon color={theme.primary} size={22} />
            </View>
            <View style={styles.titleTextCol}>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                My Trips
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                {isVerifiedActive
                  ? "Assigned dispatches and journey logs"
                  : "Verification status and dispatch eligibility"}
              </Text>
            </View>
          </View>
        </View>

        {/* Verification Lifecycle Gate:
            Drivers in onboarding, under review, or unverified status ONLY see their current verification status */}
        {!isVerifiedActive ? (
          <VerificationStatusGate
            pageType="trips"
            kycState={kycState}
            isLoading={isLoading}
            onRefresh={() => fetchData(true)}
            isRefreshing={isRefreshing}
          />
        ) : isLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text
              style={[styles.centerLoadingText, { color: theme.textSecondary }]}
            >
              Loading assigned trips...
            </Text>
          </View>
        ) : error ? (
          <View
            style={[
              styles.errorCard,
              {
                backgroundColor: isDark ? "rgba(239, 68, 68, 0.12)" : "#FEF2F2",
                borderColor: theme.danger,
              },
            ]}
          >
            <Text style={[styles.errorCardText, { color: theme.danger }]}>
              {error}
            </Text>
            <Pressable
              onPress={() => fetchData()}
              style={[styles.retryBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : trips.length === 0 ? (
          /* Empty State for verified driver with no assigned trips */
          <View
            style={[
              styles.emptyContainer,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View
              style={[
                styles.emptyIconCircle,
                {
                  backgroundColor: isDark
                    ? "rgba(79, 70, 229, 0.12)"
                    : "#EEF2FF",
                },
              ]}
            >
              <TripsTruckIcon color={theme.primary} size={32} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.textPrimary }]}>
              No Trips Assigned
            </Text>
            <Text
              style={[styles.emptySubtitle, { color: theme.textSecondary }]}
            >
              You currently have no active or scheduled trips. Once fleet
              dispatch assigns a trip to you, it will appear here.
            </Text>
            <Pressable
              onPress={() => fetchData(true)}
              style={({ pressed }) => [
                styles.refreshBtn,
                { backgroundColor: theme.primary },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={styles.refreshBtnText}>Check for New Trips</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* Interactive Filter Pills */}
            {(() => {
              const ongoingCount = trips.filter((t) => t.status === "ongoing").length;
              const assignedCount = trips.filter((t) => t.status === "assigned").length;
              const completedCount = trips.filter((t) => t.status === "completed").length;

              const tabs: { key: FilterKey; label: string; count: number }[] = [
                { key: "all", label: "All", count: trips.length },
                { key: "ongoing", label: "Ongoing", count: ongoingCount },
                { key: "assigned", label: "Assigned", count: assignedCount },
                { key: "completed", label: "Completed", count: completedCount },
              ];

              return (
                <View style={styles.filterContainer}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.filterScroll}
                  >
                    {tabs.map((tab) => {
                      const isActive = selectedFilter === tab.key;
                      return (
                        <Pressable
                          key={tab.key}
                          onPress={() => setSelectedFilter(tab.key)}
                          style={({ pressed }) => [
                            styles.filterPill,
                            {
                              backgroundColor: isActive
                                ? theme.primary
                                : isDark
                                ? "rgba(255, 255, 255, 0.05)"
                                : "#F1F5F9",
                              borderColor: isActive
                                ? theme.primary
                                : isDark
                                ? "rgba(255, 255, 255, 0.08)"
                                : theme.border,
                            },
                            pressed && { opacity: 0.8 },
                          ]}
                        >
                          <Text
                            style={[
                              styles.filterPillText,
                              {
                                color: isActive ? "#FFFFFF" : theme.textSecondary,
                                fontWeight: isActive ? "800" : "600",
                              },
                            ]}
                          >
                            {tab.label}
                          </Text>
                          <View
                            style={[
                              styles.filterCountPill,
                              {
                                backgroundColor: isActive
                                  ? "rgba(255, 255, 255, 0.25)"
                                  : isDark
                                  ? "rgba(255, 255, 255, 0.08)"
                                  : "#E2E8F0",
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.filterCountPillText,
                                {
                                  color: isActive ? "#FFFFFF" : theme.textPrimary,
                                },
                              ]}
                            >
                              {tab.count}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              );
            })()}

            {/* Filtered Dynamic Trips Cards List */}
            {(() => {
              const filteredTrips = trips.filter((trip) => {
                if (selectedFilter === "all") return true;
                return trip.status === selectedFilter;
              });

              if (filteredTrips.length === 0) {
                return (
                  <View
                    style={[
                      styles.emptyFilteredBox,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.emptyFilteredTitle,
                        { color: theme.textPrimary },
                      ]}
                    >
                      No {selectedFilter.charAt(0).toUpperCase() + selectedFilter.slice(1)} Trips
                    </Text>
                    <Text
                      style={[
                        styles.emptyFilteredSubtitle,
                        { color: theme.textSecondary },
                      ]}
                    >
                      There are currently no trips matching this filter.
                    </Text>
                    <Pressable
                      onPress={() => setSelectedFilter("all")}
                      style={[
                        styles.viewAllFilterBtn,
                        { backgroundColor: theme.primary },
                      ]}
                    >
                      <Text style={styles.viewAllFilterBtnText}>Show All Trips</Text>
                    </Pressable>
                  </View>
                );
              }

              return filteredTrips.map((trip) => {
                const badge = getStatusBadge(trip.status);
                const isOngoing = trip.status === "ongoing";
                const driverPayout =
                  trip.driver_share_amount != null
                    ? Number(trip.driver_share_amount)
                    : Math.round(
                        ((Number(trip.trip_amount || 0) *
                          (Number(trip.driver_share_percent) || 30)) /
                          100) *
                          100
                      ) / 100;

                return (
                  <Pressable
                    key={trip.id}
                    onPress={() => router.push(`/trip/${trip.id}`)}
                    style={({ pressed }) => [
                      styles.tripCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: isDark
                          ? isOngoing
                            ? "rgba(2, 132, 199, 0.4)"
                            : theme.border
                          : isOngoing
                          ? "rgba(2, 132, 199, 0.3)"
                          : theme.border,
                        shadowColor: isDark ? "#000000" : "#0F172A",
                      },
                      pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
                    ]}
                  >
                    <View style={styles.cardTopRow}>
                      <View style={styles.tripIdCol}>
                        <Text style={[styles.tripId, { color: theme.primary }]}>
                          {trip.trip_number || `#TRP-${trip.id}`}
                        </Text>
                        <View style={styles.dateRow}>
                          <CalendarClockIcon color={theme.textMuted} size={13} />
                          <Text
                            style={[
                              styles.tripDate,
                              { color: theme.textSecondary },
                            ]}
                          >
                            {formatTripDate(trip)}
                          </Text>
                        </View>
                      </View>

                      <View
                        style={[
                          styles.statusBadge,
                          {
                            backgroundColor: badge.bg,
                          },
                        ]}
                      >
                        {isOngoing && <View style={styles.cardStatusLiveDot} />}
                        <Text
                          style={[styles.statusText, { color: badge.color }]}
                        >
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    {/* Company Name if present */}
                    {trip.company_name && (
                      <View
                        style={[
                          styles.companyRow,
                          {
                            backgroundColor: isDark
                              ? "rgba(255, 255, 255, 0.04)"
                              : "#F8FAFC",
                          },
                        ]}
                      >
                        <BuildingIcon color={theme.textMuted} size={13} />
                        <Text
                          style={[
                            styles.companyName,
                            { color: theme.textSecondary },
                          ]}
                          numberOfLines={1}
                        >
                          {trip.company_name}
                        </Text>
                      </View>
                    )}

                    {/* Route Timeline */}
                    <View style={styles.routeBox}>
                      <View style={styles.routeItem}>
                        <View
                          style={[
                            styles.stopDot,
                            { backgroundColor: theme.primary },
                          ]}
                        >
                          <View style={styles.stopInnerDot} />
                        </View>
                        <View style={styles.routeTextContainer}>
                          <Text
                            style={[styles.stopLabel, { color: theme.textMuted }]}
                          >
                            PICKUP
                          </Text>
                          <Text
                            style={[
                              styles.routeAddress,
                              { color: theme.textPrimary },
                            ]}
                            numberOfLines={2}
                          >
                            {trip.pickup_location || "Pickup location not specified"}
                          </Text>
                        </View>
                      </View>

                      <View
                        style={[
                          styles.routeConnector,
                          {
                            backgroundColor: isDark
                              ? "rgba(100, 116, 139, 0.3)"
                              : theme.border,
                          },
                        ]}
                      />

                      <View style={styles.routeItem}>
                        <View
                          style={[
                            styles.stopDot,
                            { backgroundColor: theme.tertiary },
                          ]}
                        >
                          <View style={styles.stopInnerDot} />
                        </View>
                        <View style={styles.routeTextContainer}>
                          <Text
                            style={[styles.stopLabel, { color: theme.textMuted }]}
                          >
                            DROPOFF
                          </Text>
                          <Text
                            style={[
                              styles.routeAddress,
                              { color: theme.textPrimary },
                            ]}
                            numberOfLines={2}
                          >
                            {trip.drop_location || "Drop location not specified"}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.cardDivider,
                        {
                          backgroundColor: isDark
                            ? "rgba(255, 255, 255, 0.06)"
                            : theme.borderLight,
                        },
                      ]}
                    />

                    {/* Card Footer: Clean Driver Payout (zero split share) & View Details */}
                    <View style={styles.cardFooter}>
                      <View style={styles.footerFareLeft}>
                        <View
                          style={[
                            styles.footerIconCircle,
                            {
                              backgroundColor: isDark
                                ? "rgba(16, 185, 129, 0.15)"
                                : "#ECFDF5",
                            },
                          ]}
                        >
                          <WalletPayoutIcon color="#10B981" size={17} />
                        </View>
                        <View>
                          <Text
                            style={[
                              styles.fareLabel,
                              { color: theme.textSecondary },
                            ]}
                          >
                            Trip Payout
                          </Text>
                          <Text
                            style={[
                              styles.fareValue,
                              { color: isDark ? "#34D399" : "#059669" },
                            ]}
                          >
                            ₹{Number(driverPayout || 0).toLocaleString("en-IN")}
                          </Text>
                        </View>
                      </View>

                      <View
                        style={[
                          styles.viewDetailsBtn,
                          {
                            backgroundColor: isDark
                              ? "rgba(79, 70, 229, 0.15)"
                              : "#EEF2FF",
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.viewDetailsBtnText,
                            { color: theme.primary },
                          ]}
                        >
                          Details
                        </Text>
                        <ChevronRightIcon color={theme.primary} size={14} />
                      </View>
                    </View>
                  </Pressable>
                );
              });
            })()}
          </>
        )}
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
    paddingTop: 16,
    paddingBottom: 40,
  },

  headerRow: {
    marginBottom: 16,
  },
  titleWithIcon: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  titleIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  titleTextCol: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "500",
    marginTop: 2,
  },

  /* Filter Pills */
  filterContainer: {
    marginBottom: 16,
  },
  filterScroll: {
    flexDirection: "row",
    gap: 8,
  },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 13,
  },
  filterCountPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  filterCountPillText: {
    fontSize: 11,
    fontWeight: "700",
  },

  emptyFilteredBox: {
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    alignItems: "center",
    marginVertical: 14,
  },
  emptyFilteredTitle: {
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 6,
  },
  emptyFilteredSubtitle: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 14,
  },
  viewAllFilterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  viewAllFilterBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },

  centerLoading: {
    paddingVertical: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  centerLoadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: "500",
  },

  errorCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    marginVertical: 20,
  },
  errorCardText: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 12,
  },
  retryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },

  emptyContainer: {
    borderRadius: 20,
    padding: 28,
    borderWidth: 1,
    alignItems: "center",
    marginTop: 10,
    marginBottom: 20,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 8,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 20,
    maxWidth: 280,
  },
  refreshBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  refreshBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  /* Trip Card */
  tripCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    marginBottom: 14,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  tripIdCol: {
    flex: 1,
  },
  tripId: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 3,
  },
  tripDate: {
    fontSize: 12,
    fontWeight: "500",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  cardStatusLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#0284C7",
  },
  statusText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
  },

  companyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 12,
    alignSelf: "flex-start",
  },
  companyName: {
    fontSize: 12,
    fontWeight: "600",
  },

  routeBox: {
    marginBottom: 12,
    gap: 2,
  },
  routeItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  stopDot: {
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
  routeTextContainer: {
    flex: 1,
  },
  stopLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  routeAddress: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 1,
    lineHeight: 18,
  },
  routeConnector: {
    width: 2,
    height: 18,
    marginLeft: 8,
    marginVertical: 2,
  },

  cardDivider: {
    height: 1,
    marginVertical: 12,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  footerFareLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  footerIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  fareLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  fareValue: {
    fontSize: 18,
    fontWeight: "800",
  },
  viewDetailsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  viewDetailsBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
});