import React from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  SafeAreaView,
  Platform,
} from "react-native";
import { useTheme } from "../../hooks/useTheme";

export default function TripsScreen() {
  const { theme, isDark } = useTheme();

  const mockTrips = [
    {
      id: "#TRP-4091",
      date: "Today, 10:30 AM",
      from: "Willingdon Island Terminal, Gate 3",
      to: "Infopark Phase 2, Logistics Hub",
      status: "In Progress",
      fare: "₹1,450",
      statusColor: theme.secondary,
    },
    {
      id: "#TRP-4089",
      date: "Yesterday, 04:15 PM",
      from: "Kochi Port Trust, Berth 4",
      to: "Aluva Industrial Estate",
      status: "Completed",
      fare: "₹1,800",
      statusColor: theme.tertiary,
    },
    {
      id: "#TRP-4082",
      date: "Oct 5, 11:00 AM",
      from: "Edappally Container Depot",
      to: "Kalamassery Warehouse",
      status: "Completed",
      fare: "₹950",
      statusColor: theme.tertiary,
    },
  ];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            My Trips
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Assigned dispatches and journey logs
          </Text>
        </View>

        {mockTrips.map((trip) => (
          <View
            key={trip.id}
            style={[
              styles.tripCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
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
                    backgroundColor: isDark
                      ? "rgba(128, 131, 255, 0.12)"
                      : theme.primaryContainer,
                  },
                ]}
              >
                <Text style={[styles.statusText, { color: trip.statusColor }]}>
                  {trip.status}
                </Text>
              </View>
            </View>

            <View style={styles.routeBox}>
              <View style={styles.routeItem}>
                <Text style={[styles.routePin, { color: theme.primary }]}>●</Text>
                <Text style={[styles.routeAddress, { color: theme.textPrimary }]}>
                  {trip.from}
                </Text>
              </View>
              <View style={styles.routeItem}>
                <Text style={[styles.routePin, { color: theme.tertiary }]}>■</Text>
                <Text style={[styles.routeAddress, { color: theme.textPrimary }]}>
                  {trip.to}
                </Text>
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
        ))}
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
  headerRow: {
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "500",
    marginTop: 2,
  },
  tripCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14,
  },
  tripId: {
    fontSize: 16,
    fontWeight: "800",
  },
  tripDate: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "800",
  },
  routeBox: {
    gap: 8,
    marginVertical: 4,
  },
  routeItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  routePin: {
    fontSize: 12,
  },
  routeAddress: {
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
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
  fareLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  fareValue: {
    fontSize: 16,
    fontWeight: "800",
  },
});