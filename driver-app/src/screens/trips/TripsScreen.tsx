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
import { BuildingIcon } from "../../components/trip/TripIcons";
import { VerificationStatusGate } from "../../components/common/VerificationStatusGate";
import { getKycState } from "../../services/kyc.service";
import { getDriverTrips } from "../../services/trip.service";
import type { KycState } from "../../types/kyc";
import type { Trip, TripStatus } from "../../types/trip";

export default function TripsScreen() {
  const router = useRouter();
  const { theme, isDark } = useTheme();

  const [kycState, setKycState] = useState<KycState | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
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
              <TripsTruckIcon color={theme.primary} size={20} />
            </View>
            <View>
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
          /* Dynamic Trips Cards List (DRV-201) */
          trips.map((trip) => {
            const badge = getStatusBadge(trip.status);
            return (
              <Pressable
                key={trip.id}
                onPress={() => router.push(`/trip/${trip.id}`)}
                style={({ pressed }) => [
                  styles.tripCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    shadowColor: isDark ? "#000000" : "#0F172A",
                  },
                  pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
                ]}
              >
                <View style={styles.cardTopRow}>
                  <View>
                    <Text style={[styles.tripId, { color: theme.primary }]}>
                      {trip.trip_number || `#TRP-${trip.id}`}
                    </Text>
                    <Text
                      style={[
                        styles.tripDate,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {formatTripDate(trip)}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: badge.bg,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.statusText, { color: badge.color }]}
                    >
                      {badge.label}
                    </Text>
                  </View>
                </View>

                {/* Company Name if present */}
                {trip.company_name && (
                  <View style={styles.companyRow}>
                    <BuildingIcon color={theme.textMuted} size={14} />
                    <Text
                      style={[
                        styles.companyName,
                        { color: theme.textSecondary },
                      ]}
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
                          ? theme.border
                          : theme.borderLight,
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
                    { backgroundColor: theme.border },
                  ]}
                />

                {(() => {
                  const driverPayout = trip.driver_share_amount != null
                    ? Number(trip.driver_share_amount)
                    : Math.round((Number(trip.trip_amount || 0) * (Number(trip.driver_share_percent) || 30)) / 100 * 100) / 100;

                  return (
                    <View style={styles.cardFooter}>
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
                          style={[styles.tapHint, { color: theme.textMuted }]}
                        >
                          Tap to view details & route →
                        </Text>
                      </View>
                      <Text
                        style={[styles.fareValue, { color: theme.textPrimary }]}
                      >
                        ₹{Number(driverPayout || 0).toLocaleString("en-IN")}
                      </Text>
                    </View>
                  );
                })()}
              </Pressable>
            );
          })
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
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 40,
  },

  headerRow: {
    marginBottom: 20,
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

  tripCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    marginBottom: 16,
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
  tripId: {
    fontSize: 17,
    fontWeight: "800",
  },
  tripDate: {
    fontSize: 12,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
  },

  companyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 14,
  },
  companyName: {
    fontSize: 13,
    fontWeight: "600",
  },

  routeBox: {
    marginBottom: 16,
  },
  routeItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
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
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  routeAddress: {
    fontSize: 14,
    fontWeight: "600",
    marginTop: 1,
    lineHeight: 19,
  },
  routeConnector: {
    width: 2,
    height: 16,
    marginLeft: 8,
    marginVertical: 3,
  },

  cardDivider: {
    height: 1,
    marginVertical: 14,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  fareLabel: {
    fontSize: 13,
    fontWeight: "500",
  },
  tapHint: {
    fontSize: 11,
    marginTop: 2,
  },
  fareValue: {
    fontSize: 18,
    fontWeight: "800",
  },
});