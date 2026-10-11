import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  RefreshControl,
} from "react-native";
import { useTheme } from "../../hooks/useTheme";
import { AppHeader } from "../../components/common/AppHeader";
import { TripsTruckIcon } from "../../components/common/DashboardIcons";
import { VerificationStatusGate } from "../../components/common/VerificationStatusGate";
import { getKycState } from "../../services/kyc.service";
import type { KycState } from "../../types/kyc";

export default function TripsScreen() {
  const { theme, isDark } = useTheme();

  const [kycState, setKycState] = useState<KycState | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const fetchKyc = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    try {
      const res = await getKycState();
      if (res && res.data) {
        setKycState(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch KYC state on trips screen:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchKyc();
  }, [fetchKyc]);

  const isVerifiedActive = kycState?.status === "active";

  const mockTrips = [
    {
      id: "#TRP-4091",
      date: "Today, 10:30 AM",
      from: "Willingdon Island Terminal, Gate 3",
      to: "Infopark Phase 2, Logistics Hub",
      status: "In Progress",
      fare: "₹1,450",
      statusColor: theme.secondary,
      badgeBg: isDark ? "rgba(2, 132, 199, 0.18)" : "#E0F2FE",
    },
    {
      id: "#TRP-4089",
      date: "Yesterday, 04:15 PM",
      from: "Kochi Port Trust, Berth 4",
      to: "Aluva Industrial Estate",
      status: "Completed",
      fare: "₹1,800",
      statusColor: theme.tertiary,
      badgeBg: isDark ? "rgba(5, 150, 105, 0.18)" : "#DCFCE7",
    },
    {
      id: "#TRP-4082",
      date: "Oct 5, 11:00 AM",
      from: "Edappally Container Depot",
      to: "Kalamassery Warehouse",
      status: "Completed",
      fare: "₹950",
      statusColor: theme.tertiary,
      badgeBg: isDark ? "rgba(5, 150, 105, 0.18)" : "#DCFCE7",
    },
  ];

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
            onRefresh={() => fetchKyc(true)}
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
            onRefresh={() => fetchKyc(true)}
            isRefreshing={isRefreshing}
          />
        ) : (
          /* Trips Cards List (visible strictly after active verification approval) */
          mockTrips.map((trip) => (
            <View
              key={trip.id}
              style={[
                styles.tripCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  shadowColor: isDark ? "#000000" : "#0F172A",
                },
              ]}
            >
              <View style={styles.cardTopRow}>
                <View>
                  <Text style={[styles.tripId, { color: theme.primary }]}>
                    {trip.id}
                  </Text>
                  <Text style={[styles.tripDate, { color: theme.textSecondary }]}>
                    {trip.date}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: trip.badgeBg,
                    },
                  ]}
                >
                  <Text style={[styles.statusText, { color: trip.statusColor }]}>
                    {trip.status}
                  </Text>
                </View>
              </View>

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
                    <Text style={[styles.stopLabel, { color: theme.textMuted }]}>
                      PICKUP
                    </Text>
                    <Text style={[styles.routeAddress, { color: theme.textPrimary }]}>
                      {trip.from}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.routeConnector,
                    { backgroundColor: isDark ? theme.border : theme.borderLight },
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
                    <Text style={[styles.stopLabel, { color: theme.textMuted }]}>
                      DROPOFF
                    </Text>
                    <Text style={[styles.routeAddress, { color: theme.textPrimary }]}>
                      {trip.to}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={[styles.cardDivider, { backgroundColor: theme.border }]} />

              <View style={styles.cardFooter}>
                <Text style={[styles.fareLabel, { color: theme.textSecondary }]}>
                  Trip Payout
                </Text>
                <Text style={[styles.fareValue, { color: theme.textPrimary }]}>
                  {trip.fare}
                </Text>
              </View>
            </View>
          ))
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
    marginBottom: 16,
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
  fareValue: {
    fontSize: 18,
    fontWeight: "800",
  },
});