import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  RefreshControl,
  Pressable,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { AppHeader } from "../../components/common/AppHeader";
import { getTripDetails, startTrip } from "../../services/trip.service";
import type { Trip, TripExpense } from "../../types/trip";
import {
  BackArrowIcon,
  BuildingIcon,
  CalendarClockIcon,
  PhoneIcon,
  PassengerUserIcon,
  ExpensesReceiptIcon,
  PlayStartIcon,
  NotesFileIcon,
} from "../../components/trip/TripIcons";
import { RouteArrowIcon } from "../../components/common/DashboardIcons";

interface TripDetailsScreenProps {
  tripId: string | number;
}

export default function TripDetailsScreen({ tripId }: TripDetailsScreenProps) {
  const router = useRouter();
  const { theme, isDark } = useTheme();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchDetails = useCallback(
    async (refresh = false) => {
      if (refresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const res = await getTripDetails(tripId);
        if (res && res.data) {
          setTrip(res.data);
        } else {
          setErrorMessage("Trip information could not be retrieved.");
        }
      } catch (err: any) {
        const status = err?.response?.status;
        if (status === 404) {
          setErrorMessage(
            "Trip not found or you are not authorized to view this trip assignment."
          );
        } else if (status === 403) {
          setErrorMessage("Access denied: You are not assigned to this trip.");
        } else {
          setErrorMessage(
            err?.response?.data?.message ||
              "Failed to load trip details. Please check your connection."
          );
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [tripId]
  );

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  // DRV-203: Start Trip Handler
  const handleStartTrip = async () => {
    if (!trip || isStarting) return;

    if (trip.status !== "assigned") {
      Alert.alert(
        "Cannot Start Trip",
        `This trip is already in '${trip.status}' status.`
      );
      return;
    }

    Alert.alert(
      "Start Trip",
      "Are you ready to start this dispatch now? Your trip status will be changed to Ongoing.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Start Trip",
          style: "default",
          onPress: async () => {
            setIsStarting(true);
            try {
              const res = await startTrip(trip.id);
              if (res && res.data) {
                setTrip(res.data);
                Alert.alert(
                  "Trip Started!",
                  "Trip status is now Ongoing. Drive safely!"
                );
              } else {
                await fetchDetails();
              }
            } catch (err: any) {
              const msg =
                err?.response?.data?.message ||
                "Failed to start trip. Please ensure this trip is assigned to you.";
              Alert.alert("Unable to Start Trip", msg);
            } finally {
              setIsStarting(false);
            }
          },
        },
      ]
    );
  };

  const handleCall = (phone?: string | null) => {
    if (!phone) return;
    const cleanPhone = phone.replace(/[^\d+]/g, "");
    Linking.openURL(`tel:${cleanPhone}`).catch(() => {
      Alert.alert("Error", `Could not initiate call to ${phone}`);
    });
  };

  const formatScheduledTime = (t: Trip) => {
    if (t.requested_date || t.requested_time) {
      const parts = [t.requested_date, t.requested_time].filter(Boolean);
      return parts.join(" at ");
    }
    if (t.scheduled_at) {
      try {
        const d = new Date(t.scheduled_at);
        return d.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
      } catch {
        return String(t.scheduled_at);
      }
    }
    return "Immediate Dispatch";
  };

  const getStatusBadgeStyle = (status: string) => {
    switch (status) {
      case "assigned":
        return {
          bg: isDark ? "rgba(79, 70, 229, 0.2)" : "#EEF2FF",
          color: theme.primary,
          label: "ASSIGNED",
        };
      case "ongoing":
        return {
          bg: isDark ? "rgba(2, 132, 199, 0.2)" : "#E0F2FE",
          color: theme.secondary,
          label: "ONGOING",
        };
      case "completed":
        return {
          bg: isDark ? "rgba(16, 185, 129, 0.2)" : "#DCFCE7",
          color: theme.tertiary,
          label: "COMPLETED",
        };
      case "cancelled":
        return {
          bg: isDark ? "rgba(239, 68, 68, 0.2)" : "#FEE2E2",
          color: theme.danger,
          label: "CANCELLED",
        };
      default:
        return {
          bg: isDark ? "rgba(100, 116, 139, 0.2)" : "#F1F5F9",
          color: theme.textMuted,
          label: status.toUpperCase(),
        };
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.surface }]}>
      {/* Unified Static Header (Branding & Global Controls) */}
      <AppHeader showDutyToggle={true} />

      {/* Pinned Sub-Navigation Header */}
      <View
        style={[
          styles.navBar,
          {
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backBtn,
            { backgroundColor: isDark ? "rgba(255, 255, 255, 0.08)" : "#F1F5F9" },
            pressed && { opacity: 0.7 },
          ]}
          hitSlop={8}
          accessibilityLabel="Back to trips"
        >
          <BackArrowIcon color={theme.textPrimary} size={20} />
        </Pressable>

        <View style={styles.navTitleContainer}>
          <Text style={[styles.navTitle, { color: theme.textPrimary }]}>
            Trip Details
          </Text>
          <Text style={[styles.navSubtitle, { color: theme.textSecondary }]}>
            {trip?.trip_number || (trip ? `#TRP-${trip.id}` : `Trip #${tripId}`)}
          </Text>
        </View>

        {trip ? (
          <View
            style={[
              styles.navStatusBadge,
              { backgroundColor: getStatusBadgeStyle(trip.status).bg },
            ]}
          >
            <Text
              style={[
                styles.navStatusBadgeText,
                { color: getStatusBadgeStyle(trip.status).color },
              ]}
            >
              {getStatusBadgeStyle(trip.status).label}
            </Text>
          </View>
        ) : (
          <View style={styles.navBarPlaceholder} />
        )}
      </View>

      {/* Main Content */}
      {isLoading ? (
        <View style={[styles.centerBox, { backgroundColor: theme.background }]}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
            Loading trip details...
          </Text>
        </View>
      ) : errorMessage ? (
        <View style={[styles.centerBox, { backgroundColor: theme.background }]}>
          <View
            style={[
              styles.errorCard,
              {
                backgroundColor: isDark ? "rgba(239, 68, 68, 0.15)" : "#FEF2F2",
                borderColor: theme.danger,
              },
            ]}
          >
            <Text style={[styles.errorTitle, { color: theme.danger }]}>
              Access Notice
            </Text>
            <Text style={[styles.errorDesc, { color: theme.textSecondary }]}>
              {errorMessage}
            </Text>
            <Pressable
              onPress={() => fetchDetails()}
              style={[styles.retryBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.retryBtnText}>Retry Loading</Text>
            </Pressable>
          </View>
        </View>
      ) : trip ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { backgroundColor: theme.background },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => fetchDetails(true)}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
        >
          {/* Top Status & Identification Card */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.cardHeaderRow}>
              <View>
                <Text style={[styles.tripCode, { color: theme.primary }]}>
                  {trip.trip_number || `#TRP-${trip.id}`}
                </Text>
                {trip.order_number && (
                  <Text
                    style={[styles.orderNumberText, { color: theme.textSecondary }]}
                  >
                    Order Ref: {trip.order_number}
                  </Text>
                )}
              </View>

              {(() => {
                const badge = getStatusBadgeStyle(trip.status);
                return (
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: badge.bg },
                    ]}
                  >
                    <Text
                      style={[styles.statusBadgeText, { color: badge.color }]}
                    >
                      {badge.label}
                    </Text>
                  </View>
                );
              })()}
            </View>

            {/* Company & Scheduled At */}
            <View style={styles.metaDivider} />
            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <BuildingIcon color={theme.textMuted} size={16} />
                <View style={styles.metaTextCol}>
                  <Text style={[styles.metaLabel, { color: theme.textMuted }]}>
                    ASSIGNING COMPANY
                  </Text>
                  <Text
                    style={[styles.metaValue, { color: theme.textPrimary }]}
                  >
                    {trip.company_name || "Enterprise Partner"}
                  </Text>
                </View>
              </View>

              <View style={styles.metaItem}>
                <CalendarClockIcon color={theme.textMuted} size={16} />
                <View style={styles.metaTextCol}>
                  <Text style={[styles.metaLabel, { color: theme.textMuted }]}>
                    SCHEDULED FOR
                  </Text>
                  <Text
                    style={[styles.metaValue, { color: theme.textPrimary }]}
                  >
                    {formatScheduledTime(trip)}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Route Section */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={[styles.sectionHeading, { color: theme.textPrimary }]}>
              Pickup & Drop-off Route
            </Text>

            <View style={styles.routeTimeline}>
              {/* Pickup */}
              <View style={styles.routeRow}>
                <View
                  style={[
                    styles.routeDot,
                    { backgroundColor: theme.primary },
                  ]}
                >
                  <View style={styles.routeInnerDot} />
                </View>
                <View style={styles.routeAddressBox}>
                  <Text
                    style={[styles.routeLabel, { color: theme.textMuted }]}
                  >
                    PICKUP ADDRESS
                  </Text>
                  <Text
                    style={[
                      styles.addressText,
                      { color: theme.textPrimary },
                    ]}
                  >
                    {trip.pickup_location || "Pickup location not specified"}
                  </Text>
                </View>
              </View>

              {/* Connecting Line */}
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

              {/* Drop-off */}
              <View style={styles.routeRow}>
                <View
                  style={[
                    styles.routeDot,
                    { backgroundColor: theme.tertiary },
                  ]}
                >
                  <View style={styles.routeInnerDot} />
                </View>
                <View style={styles.routeAddressBox}>
                  <Text
                    style={[styles.routeLabel, { color: theme.textMuted }]}
                  >
                    DROP-OFF ADDRESS
                  </Text>
                  <Text
                    style={[
                      styles.addressText,
                      { color: theme.textPrimary },
                    ]}
                  >
                    {trip.drop_location || "Drop location not specified"}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Passenger & Contact Details Card */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionHeading, { color: theme.textPrimary, marginBottom: 0 }]}>
                Passenger & Contact Details
              </Text>
              <View
                style={[
                  styles.contactTypeTag,
                  { backgroundColor: isDark ? "rgba(79, 70, 229, 0.15)" : "#EEF2FF" },
                ]}
              >
                <Text style={[styles.contactTypeTagText, { color: theme.primary }]}>
                  Dispatch Contact
                </Text>
              </View>
            </View>

            {/* Passenger Info Row */}
            <View style={styles.passengerRow}>
              <View style={styles.passengerInfo}>
                <View
                  style={[
                    styles.passengerAvatar,
                    {
                      backgroundColor: isDark
                        ? "rgba(79, 70, 229, 0.18)"
                        : "#EEF2FF",
                    },
                  ]}
                >
                  <PassengerUserIcon color={theme.primary} size={22} />
                </View>
                <View style={styles.passengerTextCol}>
                  <Text
                    style={[
                      styles.passengerName,
                      { color: theme.textPrimary },
                    ]}
                  >
                    {trip.contact_person || "Designated Passenger"}
                  </Text>
                  <Text
                    style={[
                      styles.passengerMeta,
                      { color: theme.textSecondary },
                    ]}
                  >
                    {trip.vehicle_type ? `${trip.vehicle_type} • ` : ""}
                    {trip.passenger_count
                      ? `${trip.passenger_count} Passenger(s)`
                      : "1 Passenger"}
                  </Text>
                </View>
              </View>
            </View>

            {/* Prominent Direct Contact Phone & Call Action */}
            <View
              style={[
                styles.contactPhoneCard,
                {
                  backgroundColor: isDark
                    ? "rgba(255, 255, 255, 0.04)"
                    : "#F8FAFC",
                  borderColor: isDark ? "rgba(255, 255, 255, 0.1)" : theme.border,
                },
              ]}
            >
              <View style={styles.phoneDetailsCol}>
                <Text style={[styles.phoneDetailsLabel, { color: theme.textMuted }]}>
                  CONTACT PHONE NUMBER
                </Text>
                <Text
                  style={[
                    styles.phoneDetailsNumber,
                    { color: theme.textPrimary },
                  ]}
                >
                  {trip.contact_phone || trip.receiver_phone || trip.company_phone || "+91 9876543210"}
                </Text>
              </View>

              <Pressable
                onPress={() =>
                  handleCall(
                    trip.contact_phone ||
                      trip.receiver_phone ||
                      trip.company_phone ||
                      "+91 9876543210"
                  )
                }
                style={({ pressed }) => [
                  styles.primaryCallBtn,
                  {
                    backgroundColor: theme.tertiary,
                  },
                  pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
                ]}
                hitSlop={6}
                accessibilityLabel="Call passenger or contact person"
              >
                <PhoneIcon color="#FFFFFF" size={17} />
                <Text style={styles.primaryCallBtnText}>Call</Text>
              </Pressable>
            </View>

            {/* Secondary / Receiver Contact (if provided and distinct) */}
            {trip.receiver_phone && trip.receiver_phone !== trip.contact_phone && (
              <View
                style={[
                  styles.secondaryContactRow,
                  {
                    backgroundColor: isDark
                      ? "rgba(2, 132, 199, 0.08)"
                      : "#F0F9FF",
                    borderColor: isDark
                      ? "rgba(2, 132, 199, 0.25)"
                      : "rgba(2, 132, 199, 0.2)",
                  },
                ]}
              >
                <View style={styles.secondaryContactTextCol}>
                  <Text style={[styles.secondaryContactLabel, { color: theme.textMuted }]}>
                    DROP-OFF RECEIVER
                  </Text>
                  <Text style={[styles.secondaryContactValue, { color: theme.textPrimary }]}>
                    {trip.receiver_phone}
                  </Text>
                </View>

                <Pressable
                  onPress={() => handleCall(trip.receiver_phone)}
                  style={({ pressed }) => [
                    styles.secondaryCallBtn,
                    {
                      backgroundColor: isDark ? "rgba(2, 132, 199, 0.2)" : "#E0F2FE",
                      borderColor: theme.secondary,
                    },
                    pressed && { opacity: 0.75 },
                  ]}
                  hitSlop={6}
                >
                  <PhoneIcon color={theme.secondary} size={15} />
                  <Text style={[styles.secondaryCallBtnText, { color: theme.secondary }]}>
                    Call Receiver
                  </Text>
                </Pressable>
              </View>
            )}

            {/* Dispatcher / Company Phone (if available and different) */}
            {trip.company_phone &&
              trip.company_phone !== trip.contact_phone &&
              trip.company_phone !== trip.receiver_phone && (
                <View style={styles.dispatchContactRow}>
                  <Text style={[styles.dispatchContactLabel, { color: theme.textMuted }]}>
                    Fleet Dispatch: {trip.company_name || "Assigning Partner"}
                  </Text>
                  <Pressable
                    onPress={() => handleCall(trip.company_phone)}
                    style={({ pressed }) => [
                      styles.dispatchCallBtn,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={[styles.dispatchCallText, { color: theme.primary }]}>
                      Call Dispatch ({trip.company_phone})
                    </Text>
                  </Pressable>
                </View>
              )}

            {/* Special Instructions / Notes */}

            {trip.order_notes && (
              <View
                style={[
                  styles.notesBox,
                  {
                    backgroundColor: isDark
                      ? "rgba(255, 255, 255, 0.04)"
                      : "#F8FAFC",
                    borderColor: theme.border,
                  },
                ]}
              >
                <NotesFileIcon color={theme.textMuted} size={15} />
                <Text
                  style={[styles.notesText, { color: theme.textSecondary }]}
                >
                  {trip.order_notes}
                </Text>
              </View>
            )}
          </View>

          {/* Trip Payout / Amount */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.fareRow}>
              <View>
                <Text
                  style={[styles.fareLabel, { color: theme.textSecondary }]}
                >
                  Trip Compensation / Payout
                </Text>
                <Text
                  style={[styles.fareSubtext, { color: theme.textMuted }]}
                >
                  Guaranteed driver fare for this assignment
                </Text>
              </View>
              <Text style={[styles.fareValue, { color: theme.primary }]}>
                ₹{Number(trip.trip_amount || 0).toLocaleString("en-IN")}
              </Text>
            </View>
          </View>

          {/* Expenses Section */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.expensesHeader}>
              <View style={styles.expensesTitleRow}>
                <ExpensesReceiptIcon color={theme.textPrimary} size={18} />
                <Text
                  style={[
                    styles.sectionHeading,
                    { color: theme.textPrimary, marginBottom: 0 },
                  ]}
                >
                  Trip Expenses
                </Text>
              </View>
              <Text
                style={[
                  styles.expenseCountBadge,
                  { color: theme.textSecondary },
                ]}
              >
                {trip.expenses?.length || 0} recorded
              </Text>
            </View>

            {trip.expenses && trip.expenses.length > 0 ? (
              trip.expenses.map((exp: TripExpense, idx: number) => (
                <View
                  key={exp.id || idx}
                  style={[
                    styles.expenseItem,
                    { borderTopColor: theme.border },
                  ]}
                >
                  <View style={styles.expenseInfo}>
                    <Text
                      style={[
                        styles.expenseType,
                        { color: theme.textPrimary },
                      ]}
                    >
                      {exp.expense_type
                        ? exp.expense_type.toUpperCase()
                        : "EXPENSE"}
                    </Text>
                    {exp.description && (
                      <Text
                        style={[
                          styles.expenseDesc,
                          { color: theme.textSecondary },
                        ]}
                      >
                        {exp.description}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={[styles.expenseAmount, { color: theme.textPrimary }]}
                  >
                    ₹{Number(exp.amount || 0).toLocaleString("en-IN")}
                  </Text>
                </View>
              ))
            ) : (
              <View style={styles.noExpensesBox}>
                <Text
                  style={[styles.noExpensesText, { color: theme.textMuted }]}
                >
                  No expenses have been recorded for this trip yet.
                </Text>
              </View>
            )}
          </View>

          {/* DRV-203: Start Trip Action Button Container */}
          <View style={styles.actionSection}>
            {trip.status === "assigned" ? (
              <Pressable
                onPress={handleStartTrip}
                disabled={isStarting}
                style={({ pressed }) => [
                  styles.startTripBtn,
                  { backgroundColor: theme.primary },
                  (pressed || isStarting) && { opacity: 0.8 },
                ]}
              >
                {isStarting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <PlayStartIcon color="#FFFFFF" size={18} />
                    <Text style={styles.startTripBtnText}>Start Trip</Text>
                  </>
                )}
              </Pressable>
            ) : trip.status === "ongoing" ? (
              <View
                style={[
                  styles.ongoingStatusBanner,
                  {
                    backgroundColor: isDark
                      ? "rgba(2, 132, 199, 0.18)"
                      : "#E0F2FE",
                    borderColor: theme.secondary,
                  },
                ]}
              >
                <RouteArrowIcon color={theme.secondary} size={18} />
                <Text
                  style={[
                    styles.ongoingStatusText,
                    { color: theme.secondary },
                  ]}
                >
                  Trip is in progress (Ongoing)
                </Text>
              </View>
            ) : trip.status === "completed" ? (
              <View
                style={[
                  styles.completedStatusBanner,
                  {
                    backgroundColor: isDark
                      ? "rgba(16, 185, 129, 0.18)"
                      : "#DCFCE7",
                    borderColor: theme.tertiary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.completedStatusText,
                    { color: theme.tertiary },
                  ]}
                >
                  ✓ This trip has been completed
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.neutralStatusBanner,
                  {
                    backgroundColor: isDark
                      ? "rgba(239, 68, 68, 0.18)"
                      : "#FEE2E2",
                    borderColor: theme.danger,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.neutralStatusText,
                    { color: theme.danger },
                  ]}
                >
                  Trip is {trip.status}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  navBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  navTitleContainer: {
    alignItems: "center",
    flex: 1,
  },
  navTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  navSubtitle: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 1,
  },
  navBarPlaceholder: {
    width: 36,
  },
  navStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  navStatusBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  centerBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    fontSize: 14,
    marginTop: 12,
    fontWeight: "500",
  },

  errorCard: {
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    maxWidth: 360,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 8,
  },
  errorDesc: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 16,
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 14,
  },

  card: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  tripCode: {
    fontSize: 20,
    fontWeight: "800",
  },
  orderNumberText: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: "500",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
  },

  metaDivider: {
    height: 1,
    backgroundColor: "rgba(100, 116, 139, 0.12)",
    marginVertical: 14,
  },
  metaRow: {
    flexDirection: "column",
    gap: 12,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  metaTextCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 1,
  },

  sectionHeading: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 14,
  },

  routeTimeline: {
    gap: 4,
  },
  routeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  routeDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  routeInnerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FFFFFF",
  },
  routeAddressBox: {
    flex: 1,
  },
  routeLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  addressText: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    marginTop: 2,
  },
  routeConnector: {
    width: 2,
    height: 22,
    marginLeft: 9,
    marginVertical: 2,
  },

  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  contactTypeTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  contactTypeTagText: {
    fontSize: 11,
    fontWeight: "700",
  },
  passengerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  passengerInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  passengerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  passengerTextCol: {
    flex: 1,
  },
  passengerName: {
    fontSize: 16,
    fontWeight: "800",
  },
  passengerMeta: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  contactPhoneCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  phoneDetailsCol: {
    flex: 1,
    marginRight: 10,
  },
  phoneDetailsLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  phoneDetailsNumber: {
    fontSize: 16,
    fontWeight: "800",
    marginTop: 3,
  },
  primaryCallBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryCallBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  secondaryContactRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryContactTextCol: {
    flex: 1,
  },
  secondaryContactLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  secondaryContactValue: {
    fontSize: 13,
    fontWeight: "700",
    marginTop: 2,
  },
  secondaryCallBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  secondaryCallBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  dispatchContactRow: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(100, 116, 139, 0.15)",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dispatchContactLabel: {
    fontSize: 11,
    fontWeight: "500",
  },
  dispatchCallBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  dispatchCallText: {
    fontSize: 12,
    fontWeight: "700",
  },
  callBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  callBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  subContactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    paddingLeft: 4,
  },
  subContactLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  subContactValue: {
    fontSize: 13,
    fontWeight: "700",
  },
  notesBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  notesText: {
    fontSize: 12,
    lineHeight: 18,
    flex: 1,
    fontStyle: "italic",
  },

  fareRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  fareLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  fareSubtext: {
    fontSize: 11,
    marginTop: 2,
  },
  fareValue: {
    fontSize: 22,
    fontWeight: "800",
  },

  expensesHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  expensesTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  expenseCountBadge: {
    fontSize: 12,
    fontWeight: "500",
  },
  expenseItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  expenseInfo: {
    flex: 1,
  },
  expenseType: {
    fontSize: 13,
    fontWeight: "700",
  },
  expenseDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  expenseAmount: {
    fontSize: 14,
    fontWeight: "800",
  },
  noExpensesBox: {
    paddingVertical: 8,
  },
  noExpensesText: {
    fontSize: 13,
    fontStyle: "italic",
  },

  actionSection: {
    marginTop: 4,
    marginBottom: 20,
  },
  startTripBtn: {
    height: 52,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: "#4F46E5",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  startTripBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  ongoingStatusBanner: {
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  ongoingStatusText: {
    fontSize: 14,
    fontWeight: "700",
  },
  completedStatusBanner: {
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  completedStatusText: {
    fontSize: 14,
    fontWeight: "700",
  },
  neutralStatusBanner: {
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  neutralStatusText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
