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
import { getTripDetails, startTrip, estimateTripRoute } from "../../services/trip.service";
import type { Trip, TripExpense, RouteEstimate } from "../../types/trip";
import { InAppRouteMap } from "../../components/trip/InAppRouteMap";
import {
  BackArrowIcon,
  BuildingIcon,
  CalendarClockIcon,
  PhoneIcon,
  PassengerUserIcon,
  ExpensesReceiptIcon,
  PlayStartIcon,
  NotesFileIcon,
  NavigationIcon,
  WalletPayoutIcon,
  ShieldCheckIcon,
  CarFrontIcon,
  ChevronRightIcon,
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
  const [routeEstimate, setRouteEstimate] = useState<RouteEstimate | null>(null);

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

  // Fetch route estimate & polyline strictly through backend proxy
  useEffect(() => {
    if (trip?.pickup_location && trip?.drop_location) {
      let isCancelled = false;
      estimateTripRoute(trip.pickup_location, trip.drop_location)
        .then((res) => {
          if (!isCancelled && res?.data) {
            setRouteEstimate(res.data);
          }
        })
        .catch((err) => {
          // Graceful fallback: UI will still show stops cleanly
          console.warn("Could not fetch route estimate:", err?.message);
        });

      return () => {
        isCancelled = true;
      };
    }
  }, [trip?.pickup_location, trip?.drop_location]);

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
              styles.heroCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.heroTopRow}>
              <View style={styles.heroCodeCol}>
                <View style={styles.heroCodeRow}>
                  <Text style={[styles.tripCode, { color: theme.primary }]}>
                    {trip.trip_number || `#TRP-${trip.id}`}
                  </Text>
                </View>
                {trip.order_number && (
                  <View
                    style={[
                      styles.orderBadge,
                      {
                        backgroundColor: isDark
                          ? "rgba(255, 255, 255, 0.06)"
                          : "#F1F5F9",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.orderBadgeText,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Ref: {trip.order_number}
                    </Text>
                  </View>
                )}
              </View>

              {(() => {
                const badge = getStatusBadgeStyle(trip.status);
                const isLive = trip.status === "ongoing";
                return (
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: badge.bg },
                    ]}
                  >
                    {isLive && <View style={styles.statusLiveDot} />}
                    <Text
                      style={[styles.statusBadgeText, { color: badge.color }]}
                    >
                      {badge.label}
                    </Text>
                  </View>
                );
              })()}
            </View>

            {/* Quick Meta Info Grid */}
            <View
              style={[
                styles.metaGrid,
                {
                  borderTopColor: isDark
                    ? "rgba(255, 255, 255, 0.08)"
                    : theme.borderLight,
                },
              ]}
            >
              <View style={styles.metaTile}>
                <View
                  style={[
                    styles.metaIconWrap,
                    {
                      backgroundColor: isDark
                        ? "rgba(255, 255, 255, 0.05)"
                        : "#F8FAFC",
                    },
                  ]}
                >
                  <BuildingIcon color={theme.textMuted} size={15} />
                </View>
                <View style={styles.metaTileText}>
                  <Text style={[styles.metaTileLabel, { color: theme.textMuted }]}>
                    ASSIGNING COMPANY
                  </Text>
                  <Text
                    style={[styles.metaTileValue, { color: theme.textPrimary }]}
                    numberOfLines={1}
                  >
                    {trip.company_name || "Enterprise Partner"}
                  </Text>
                </View>
              </View>

              <View style={styles.metaTile}>
                <View
                  style={[
                    styles.metaIconWrap,
                    {
                      backgroundColor: isDark
                        ? "rgba(255, 255, 255, 0.05)"
                        : "#F8FAFC",
                    },
                  ]}
                >
                  <CalendarClockIcon color={theme.textMuted} size={15} />
                </View>
                <View style={styles.metaTileText}>
                  <Text style={[styles.metaTileLabel, { color: theme.textMuted }]}>
                    SCHEDULED FOR
                  </Text>
                  <Text
                    style={[styles.metaTileValue, { color: theme.textPrimary }]}
                    numberOfLines={1}
                  >
                    {formatScheduledTime(trip)}
                  </Text>
                </View>
              </View>

              {(trip.vehicle_type || trip.passenger_count) && (
                <View style={styles.metaTileFull}>
                  <View
                    style={[
                      styles.metaIconWrap,
                      {
                        backgroundColor: isDark
                          ? "rgba(255, 255, 255, 0.05)"
                          : "#F8FAFC",
                      },
                    ]}
                  >
                    <CarFrontIcon color={theme.textMuted} size={15} />
                  </View>
                  <View style={styles.metaTileText}>
                    <Text style={[styles.metaTileLabel, { color: theme.textMuted }]}>
                      VEHICLE & PASSENGERS
                    </Text>
                    <Text
                      style={[styles.metaTileValue, { color: theme.textPrimary }]}
                    >
                      {trip.vehicle_type ? `${trip.vehicle_type} • ` : ""}
                      {trip.passenger_count
                        ? `${trip.passenger_count} Passenger(s)`
                        : "1 Passenger"}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </View>

          {/* Route Section (Self-Contained In-App Visual Pathway) */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.routeHeaderRow}>
              <View>
                <Text
                  style={[styles.sectionHeading, { color: theme.textPrimary, marginBottom: 0 }]}
                >
                  Pickup & Drop-off Route
                </Text>
                <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                  Journey route and dispatch stops
                </Text>
              </View>
            </View>

            {/* Embedded In-App Route Map (Leaflet / OSM via Backend Proxy, No External App Redirection) */}
            {(trip.pickup_location || trip.drop_location) && (
              <InAppRouteMap
                pickupCoords={routeEstimate?.pickup_coords}
                dropCoords={routeEstimate?.drop_coords}
                polyline={routeEstimate?.polyline}
                pickupLabel={trip.pickup_location || "Pickup"}
                dropLabel={trip.drop_location || "Drop-off"}
                distanceKm={routeEstimate?.distance_km ?? trip.estimated_distance_km}
                durationFormatted={
                  routeEstimate?.duration_formatted ??
                  (trip.estimated_duration_minutes
                    ? `~${trip.estimated_duration_minutes} mins`
                    : undefined)
                }
                isDark={isDark}
                height={210}
              />
            )}

            <View style={styles.routeTimeline}>
              {/* Pickup Stop */}
              <View style={styles.routeStopRow}>
                <View style={styles.timelineIndicatorCol}>
                  <View
                    style={[
                      styles.routeRing,
                      {
                        borderColor: isDark
                          ? "rgba(99, 102, 241, 0.35)"
                          : "rgba(99, 102, 241, 0.25)",
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.routeDot,
                        { backgroundColor: theme.primary },
                      ]}
                    >
                      <View style={styles.routeInnerDot} />
                    </View>
                  </View>
                  <View
                    style={[
                      styles.routeConnectorLine,
                      {
                        backgroundColor: isDark
                          ? "rgba(100, 116, 139, 0.3)"
                          : theme.border,
                      },
                    ]}
                  />
                </View>

                <View style={styles.routeAddressBox}>
                  <View style={styles.stopBadgeRow}>
                    <View
                      style={[
                        styles.stopTag,
                        {
                          backgroundColor: isDark
                            ? "rgba(99, 102, 241, 0.15)"
                            : "#EEF2FF",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.stopTagText,
                          { color: theme.primary },
                        ]}
                      >
                        PICKUP LOCATION
                      </Text>
                    </View>
                  </View>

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

              {/* Transit Pathway / Distance Telemetry if available */}
              {(trip.estimated_distance_km || trip.estimated_duration_minutes) && (
                <View style={styles.routeTelemetryRow}>
                  <View style={styles.routeTelemetryPill}>
                    <Text
                      style={[
                        styles.routeTelemetryText,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {trip.estimated_distance_km ? `${trip.estimated_distance_km} km` : ""}
                      {trip.estimated_distance_km && trip.estimated_duration_minutes ? " • " : ""}
                      {trip.estimated_duration_minutes ? `~${trip.estimated_duration_minutes} mins` : ""}
                    </Text>
                  </View>
                </View>
              )}

              {/* Drop-off Stop */}
              <View style={styles.routeStopRow}>
                <View style={styles.timelineIndicatorCol}>
                  <View
                    style={[
                      styles.routeRing,
                      {
                        borderColor: isDark
                          ? "rgba(16, 185, 129, 0.35)"
                          : "rgba(16, 185, 129, 0.25)",
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.routeDot,
                        { backgroundColor: theme.tertiary },
                      ]}
                    >
                      <View style={styles.routeInnerDot} />
                    </View>
                  </View>
                </View>

                <View style={styles.routeAddressBox}>
                  <View style={styles.stopBadgeRow}>
                    <View
                      style={[
                        styles.stopTag,
                        {
                          backgroundColor: isDark
                            ? "rgba(16, 185, 129, 0.15)"
                            : "#DCFCE7",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.stopTagText,
                          { color: theme.tertiary },
                        ]}
                      >
                        DROP-OFF DESTINATION
                      </Text>
                    </View>
                  </View>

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
              <View>
                <Text
                  style={[styles.sectionHeading, { color: theme.textPrimary, marginBottom: 0 }]}
                >
                  Passenger & Contact Details
                </Text>
                <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                  Customer verification & communication
                </Text>
              </View>
              <View
                style={[
                  styles.contactTypeTag,
                  {
                    backgroundColor: isDark
                      ? "rgba(79, 70, 229, 0.15)"
                      : "#EEF2FF",
                  },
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
                        ? "rgba(79, 70, 229, 0.22)"
                        : "#EEF2FF",
                      borderColor: isDark
                        ? "rgba(99, 102, 241, 0.3)"
                        : "#C7D2FE",
                    },
                  ]}
                >
                  <Text
                    style={[styles.passengerAvatarText, { color: theme.primary }]}
                  >
                    {(trip.contact_person || "P").charAt(0).toUpperCase()}
                  </Text>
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

            {/* Direct Contact Phone & Call Action */}
            <View
              style={[
                styles.contactPhoneCard,
                {
                  backgroundColor: isDark
                    ? "rgba(255, 255, 255, 0.04)"
                    : "#F8FAFC",
                  borderColor: isDark
                    ? "rgba(255, 255, 255, 0.08)"
                    : theme.border,
                },
              ]}
            >
              <View style={styles.phoneDetailsCol}>
                <Text
                  style={[styles.phoneDetailsLabel, { color: theme.textMuted }]}
                >
                  PASSENGER PHONE NUMBER
                </Text>
                <Text
                  style={[
                    styles.phoneDetailsNumber,
                    { color: theme.textPrimary },
                  ]}
                >
                  {trip.contact_phone || trip.company_phone || "+91 9876543210"}
                </Text>
              </View>

              <Pressable
                onPress={() =>
                  handleCall(
                    trip.contact_phone ||
                      trip.company_phone ||
                      "+91 9876543210"
                  )
                }
                style={({ pressed }) => [
                  styles.primaryCallBtn,
                  pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
                ]}
                hitSlop={6}
                accessibilityLabel="Call passenger"
              >
                <PhoneIcon color="#FFFFFF" size={17} />
                <Text style={styles.primaryCallBtnText}>Call</Text>
              </Pressable>
            </View>

            {/* Dispatcher / Company Phone (if available and different) */}
            {trip.company_phone &&
              trip.company_phone !== trip.contact_phone && (
                <View
                  style={[
                    styles.dispatchContactRow,
                    {
                      borderTopColor: isDark
                        ? "rgba(255, 255, 255, 0.06)"
                        : theme.borderLight,
                    },
                  ]}
                >
                  <View style={styles.dispatchTextCol}>
                    <Text
                      style={[styles.dispatchFleetLabel, { color: theme.textMuted }]}
                    >
                      FLEET DISPATCH
                    </Text>
                    <Text
                      style={[styles.dispatchFleetName, { color: theme.textSecondary }]}
                      numberOfLines={1}
                    >
                      {trip.company_name || "Assigning Partner"}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => handleCall(trip.company_phone)}
                    style={({ pressed }) => [
                      styles.dispatchCallBtn,
                      {
                        backgroundColor: isDark
                          ? "rgba(79, 70, 229, 0.15)"
                          : "#EEF2FF",
                      },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <PhoneIcon color={theme.primary} size={13} />
                    <Text
                      style={[styles.dispatchCallText, { color: theme.primary }]}
                    >
                      Call Dispatch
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

          {/* Trip Earnings / Driver Payout (Driver split share removed as requested) */}
          {(() => {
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
              <View
                style={[
                  styles.earningsCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: isDark
                      ? "rgba(16, 185, 129, 0.3)"
                      : "rgba(16, 185, 129, 0.25)",
                  },
                ]}
              >
                <View style={styles.earningsContent}>
                  <View style={styles.earningsMainRow}>
                    <View style={styles.earningsTitleCol}>
                      <View style={styles.earningsIconAndTitle}>
                        <View
                          style={[
                            styles.earningsIconBadge,
                            {
                              backgroundColor: isDark
                                ? "rgba(16, 185, 129, 0.16)"
                                : "#ECFDF5",
                            },
                          ]}
                        >
                          <WalletPayoutIcon color="#10B981" size={20} />
                        </View>
                        <View>
                          <Text
                            style={[
                              styles.earningsTitle,
                              { color: theme.textPrimary },
                            ]}
                          >
                            Driver Payout
                          </Text>
                          <Text
                            style={[
                              styles.earningsSubtitle,
                              { color: theme.textSecondary },
                            ]}
                          >
                            Trip Fare
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.earningsAmountCol}>
                      <Text
                        style={[
                          styles.earningsAmount,
                          { color: isDark ? "#34D399" : "#059669" },
                        ]}
                      >
                        ₹{Number(driverPayout || 0).toLocaleString("en-IN")}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.earningsDivider,
                      {
                        backgroundColor: isDark
                          ? "rgba(255, 255, 255, 0.06)"
                          : theme.borderLight,
                      },
                    ]}
                  />

                  <View style={styles.earningsNoteRow}>
                    <Text
                      style={[
                        styles.earningsNoteText,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Net amount credited directly to your driver wallet upon trip completion.
                    </Text>
                  </View>
                </View>
              </View>
            );
          })()}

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
              <View
                style={[
                  styles.countBadge,
                  {
                    backgroundColor: isDark
                      ? "rgba(255, 255, 255, 0.06)"
                      : "#F1F5F9",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.expenseCountBadge,
                    { color: theme.textSecondary },
                  ]}
                >
                  {trip.expenses?.length || 0} recorded
                </Text>
              </View>
            </View>

            {trip.expenses && trip.expenses.length > 0 ? (
              trip.expenses.map((exp: TripExpense, idx: number) => (
                <View
                  key={exp.id || idx}
                  style={[
                    styles.expenseItem,
                    {
                      borderTopColor: isDark
                        ? "rgba(255, 255, 255, 0.06)"
                        : theme.borderLight,
                    },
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

          {/* Action Section */}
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
                      ? "rgba(2, 132, 199, 0.16)"
                      : "#E0F2FE",
                    borderColor: theme.secondary,
                  },
                ]}
              >
                <View style={styles.ongoingDot} />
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
    width: 38,
    height: 38,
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
    width: 38,
  },
  navStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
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

  /* Hero Card */
  heroCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  heroCodeCol: {
    flex: 1,
  },
  heroCodeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  tripCode: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  orderBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 4,
  },
  orderBadgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#0284C7",
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
  },

  metaGrid: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    gap: 10,
  },
  metaTile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  metaTileFull: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 2,
  },
  metaIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  metaTileText: {
    flex: 1,
  },
  metaTileLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  metaTileValue: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 1,
  },

  /* Standard Card */
  card: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: "800",
  },
  sectionSubtitle: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },

  /* Route Timeline */
  routeHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  navHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  navHeaderBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },

  routeTimeline: {
    gap: 6,
  },
  routeStopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  timelineIndicatorCol: {
    width: 28,
    alignItems: "center",
  },
  routeRing: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  routeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  routeInnerDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#FFFFFF",
  },
  routeConnectorLine: {
    width: 2,
    height: 34,
    marginVertical: 2,
  },
  routeAddressBox: {
    flex: 1,
    marginLeft: 10,
    paddingBottom: 8,
  },
  stopBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  stopTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  stopTagText: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  directionsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  directionsPillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  addressText: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },

  fullRouteActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  fullRouteActionContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  fullRouteActionText: {
    fontSize: 13,
    fontWeight: "700",
  },

  /* Passenger Section */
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
    borderWidth: 1,
  },
  passengerAvatarText: {
    fontSize: 18,
    fontWeight: "800",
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
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#10B981",
  },
  primaryCallBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },

  dispatchContactRow: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dispatchTextCol: {
    flex: 1,
    marginRight: 10,
  },
  dispatchFleetLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  dispatchFleetName: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  dispatchCallBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  dispatchCallText: {
    fontSize: 12,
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

  /* Earnings Card (Modern & Free of Split Share) */
  earningsCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.5,
  },
  earningsContent: {
    gap: 12,
  },
  earningsMainRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  earningsTitleCol: {
    flex: 1,
  },
  earningsIconAndTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  earningsIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  earningsTitle: {
    fontSize: 15,
    fontWeight: "800",
  },
  earningsSubtitle: {
    fontSize: 11,
    fontWeight: "500",
    marginTop: 1,
  },
  earningsAmountCol: {
    alignItems: "flex-end",
  },
  earningsAmount: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  earningsDivider: {
    height: 1,
  },
  earningsNoteRow: {
    paddingTop: 2,
  },
  earningsNoteText: {
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 17,
  },

  routeTelemetryRow: {
    paddingLeft: 36,
    marginVertical: 2,
  },
  routeTelemetryPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: "rgba(100, 116, 139, 0.08)",
  },
  routeTelemetryText: {
    fontSize: 11,
    fontWeight: "600",
  },

  /* Expenses Card */
  expensesHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  expensesTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  expenseCountBadge: {
    fontSize: 11,
    fontWeight: "600",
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

  /* Action Section */
  actionSection: {
    marginTop: 6,
    marginBottom: 20,
  },
  startTripBtn: {
    height: 54,
    borderRadius: 16,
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
  ongoingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#0284C7",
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
