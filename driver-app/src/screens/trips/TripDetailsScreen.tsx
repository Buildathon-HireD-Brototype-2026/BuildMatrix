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
  Image,
  Modal,
  TextInput,
  KeyboardAvoidingView,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { AppHeader } from "../../components/common/AppHeader";
import { useTripDetailQuery } from "../../hooks/queries/useDriverQueries";
import {
  getTripDetails,
  startTrip,
  uploadTripSelfie,
  closeTrip,
  addTripExpense,
  estimateTripRoute,
} from "../../services/trip.service";
import { getKycUploadUrl, uploadFileToR2 } from "../../services/kyc.service";
import type { Trip, TripExpense, RouteEstimate } from "../../types/trip";
import { InAppRouteMap } from "../../components/trip/InAppRouteMap";
import { FullScreenImageModal, resolvePreviewUri } from "../../components/kyc/FullScreenImageModal";
import { CameraIcon, CheckCircleIcon, EyeIcon } from "../../components/kyc/KycIcons";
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

  const {
    data: queryTrip,
    isLoading: isQueryLoading,
    refetch,
    error: queryError,
  } = useTripDetailQuery(tripId);

  const [trip, setTrip] = useState<Trip | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [routeEstimate, setRouteEstimate] = useState<RouteEstimate | null>(null);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [selfieKey, setSelfieKey] = useState<string | null>(null);
  const [isUploadingSelfie, setIsUploadingSelfie] = useState<boolean>(false);
  const [fullscreenImage, setFullscreenImage] = useState<{ uri: string; title: string } | null>(null);

  // Close Trip Modal & State
  const [isExpenseConfirmModalVisible, setIsExpenseConfirmModalVisible] = useState<boolean>(false);
  const [isZeroExpensesConfirmed, setIsZeroExpensesConfirmed] = useState<boolean>(false);
  const [isCloseModalVisible, setIsCloseModalVisible] = useState<boolean>(false);
  const [closeOtp, setCloseOtp] = useState<string>("");
  const [isClosing, setIsClosing] = useState<boolean>(false);

  // Add Expense Modal & State
  const [isExpenseModalVisible, setIsExpenseModalVisible] = useState<boolean>(false);
  const [expenseType, setExpenseType] = useState<'toll' | 'parking' | 'fuel' | 'other'>('toll');
  const [expenseAmount, setExpenseAmount] = useState<string>("");
  const [expenseDesc, setExpenseDesc] = useState<string>("");
  const [expenseReceiptUri, setExpenseReceiptUri] = useState<string | null>(null);
  const [expenseReceiptKey, setExpenseReceiptKey] = useState<string | null>(null);
  const [isUploadingReceipt, setIsUploadingReceipt] = useState<boolean>(false);
  const [expenseError, setExpenseError] = useState<string | null>(null);
  const [isSubmittingExpense, setIsSubmittingExpense] = useState<boolean>(false);

  const isLoading = isQueryLoading && !trip;

  useEffect(() => {
    if (queryTrip) {
      setTrip(queryTrip);
    }
  }, [queryTrip]);

  useEffect(() => {
    if (queryError) {
      const err = queryError as any;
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
    }
  }, [queryError]);

  useEffect(() => {
    if (trip?.start_selfie_url && !selfieKey) {
      setSelfieKey(trip.start_selfie_url);
    }
  }, [trip?.start_selfie_url, selfieKey]);

  const fetchDetails = useCallback(
    async (refresh = false) => {
      if (refresh) {
        setIsRefreshing(true);
      }
      setErrorMessage(null);

      try {
        const res = await refetch();
        if (res && res.data) {
          setTrip(res.data);
        } else if (!res.data && !trip) {
          setErrorMessage("Trip information could not be retrieved.");
        }
      } catch (err: any) {
        console.warn("Error refetching trip details:", err);
      } finally {
        setIsRefreshing(false);
      }
    },
    [refetch, trip]
  );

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

  // Seamless Start Trip Flow: Snaps driver verification selfie -> uploads -> starts trip immediately
  const handleStartTrip = async () => {
    if (!trip || isStarting || isUploadingSelfie) return;

    if (trip.status !== "assigned") {
      Alert.alert(
        "Cannot Start Trip",
        `This trip is already in '${trip.status}' status.`
      );
      return;
    }

    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Camera Permission Required",
          "Camera access is required to take your driver selfie to start the trip."
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        cameraType: ImagePicker.CameraType.front,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return; // Driver cancelled camera
      }

      const localUri = result.assets[0].uri;
      setSelfieUri(localUri);
      setIsStarting(true);
      setIsUploadingSelfie(true);

      // 1. Obtain presigned upload URL from server
      const presigned = await getKycUploadUrl("trip_start_selfie", "image/jpeg");
      const uploadUrl = presigned.data?.uploadUrl;
      const key = presigned.data?.key || presigned.data?.fileKey;

      if (!uploadUrl || !key) {
        throw new Error("Unable to obtain upload credentials from server.");
      }

      // 2. Direct upload to R2 / secure storage
      await uploadFileToR2(uploadUrl, localUri, "image/jpeg");
      setSelfieKey(key);

      // 3. Record selfie and start trip simultaneously
      await uploadTripSelfie(trip.trip_number || trip.id, key).catch(() => {});
      const res = await startTrip(trip.trip_number || trip.id, {
        start_selfie_url: key,
      });

      if (res && res.data) {
        setTrip(res.data);
        Alert.alert(
          "Trip Started!",
          "Identity verified and trip status is now Ongoing. Drive safely!"
        );
      } else {
        await fetchDetails();
      }
    } catch (err: any) {
      console.error("Start trip with selfie error:", err);
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to start trip. Please try again.";
      Alert.alert("Unable to Start Trip", msg);
    } finally {
      setIsStarting(false);
      setIsUploadingSelfie(false);
    }
  };

  // DRV-204 / Close Trip Handler
  const handleCloseTrip = async () => {
    if (!trip || isClosing) return;

    const hasExpenses = Boolean(trip?.expenses && trip.expenses.length > 0);
    if (!hasExpenses && !isZeroExpensesConfirmed) {
      Alert.alert(
        "Expenses Required",
        "Trip expenses must be logged or confirmed before closing the trip. Please review route expenses."
      );
      setIsCloseModalVisible(false);
      setIsExpenseConfirmModalVisible(true);
      return;
    }

    if (!closeOtp || closeOtp.trim().length !== 6) {
      Alert.alert(
        "Invalid OTP",
        "Please enter the complete 6-digit closing OTP provided by the client/receiver."
      );
      return;
    }

    setIsClosing(true);
    try {
      const res = await closeTrip(trip.trip_number || trip.id, {
        otp: closeOtp.trim(),
        expenses_confirmed: true,
      });
      if (res && res.data) {
        setTrip(res.data);
      } else {
        await fetchDetails();
      }
      setIsCloseModalVisible(false);
      setCloseOtp("");
      setIsZeroExpensesConfirmed(false);
      Alert.alert(
        "Trip Completed!",
        "The trip has been successfully closed. Your driver earnings have been credited to your wallet!"
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        "Failed to close trip. Please verify the OTP with the passenger and try again.";
      Alert.alert("Closure Notice", typeof msg === "string" ? msg : JSON.stringify(msg));
    } finally {
      setIsClosing(false);
    }
  };

  // Expense Receipt Pick & Upload Handler
  const handlePickExpenseReceipt = async (mode: "camera" | "library") => {
    try {
      setExpenseError(null);
      let result;
      if (mode === "camera") {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== "granted") {
          Alert.alert(
            "Camera Permission Required",
            "Camera permission is required to photograph your expense bill/receipt."
          );
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          quality: 0.85,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
          Alert.alert(
            "Gallery Permission Required",
            "Gallery permission is required to select your receipt document."
          );
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.85,
        });
      }

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const localUri = result.assets[0].uri;
        setExpenseReceiptUri(localUri);
        await handleUploadExpenseReceipt(localUri);
      }
    } catch (err: any) {
      console.warn("Receipt picker error:", err);
      Alert.alert("Document Error", err.message || "Failed to pick receipt image.");
    }
  };

  const handleUploadExpenseReceipt = async (localUri: string) => {
    setIsUploadingReceipt(true);
    setExpenseError(null);
    try {
      const presigned = await getKycUploadUrl("trip_expense_receipt", "image/jpeg");
      const uploadUrl = presigned.data?.uploadUrl;
      const key = presigned.data?.key || presigned.data?.fileKey;

      if (!uploadUrl || !key) {
        throw new Error("Unable to obtain upload credentials from server.");
      }

      await uploadFileToR2(uploadUrl, localUri, "image/jpeg");
      setExpenseReceiptKey(key);
    } catch (err: any) {
      console.warn("Expense receipt upload warning:", err);
      // Local dev fallback: persist localUri as receipt reference
      setExpenseReceiptKey(localUri);
    } finally {
      setIsUploadingReceipt(false);
    }
  };

  // Add Trip Expense Handler with Mandatory Bill/Receipt Validation
  const handleAddExpense = async () => {
    if (!trip || isSubmittingExpense) return;

    if (trip.status !== "ongoing") {
      Alert.alert(
        "Trip Not Started",
        "Trip expenses can only be added while the trip is ongoing (after starting the trip)."
      );
      return;
    }

    const trimmedAmount = expenseAmount.trim();
    if (!trimmedAmount) {
      setExpenseError("Please enter the expense amount in ₹.");
      Alert.alert("Amount Required", "Please enter the expense amount in ₹.");
      return;
    }

    const numAmount = parseFloat(trimmedAmount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setExpenseError("Please enter a valid expense amount greater than ₹0.");
      Alert.alert("Invalid Amount", "Please enter a valid expense amount in ₹.");
      return;
    }

    const receiptProof = expenseReceiptKey || expenseReceiptUri;
    if (!receiptProof) {
      setExpenseError("A photo or document proof of the bill/receipt is required.");
      Alert.alert(
        "Bill / Receipt Required",
        "Please take a photo or upload an image proof of your toll receipt, parking slip, or fuel bill before submitting."
      );
      return;
    }

    if (isUploadingReceipt) {
      Alert.alert("Uploading Document", "Please wait for the receipt document to finish uploading.");
      return;
    }

    setIsSubmittingExpense(true);
    setExpenseError(null);
    try {
      const res = await addTripExpense(trip.trip_number || trip.id, {
        expense_type: expenseType,
        amount: numAmount,
        description: expenseDesc.trim() || undefined,
        receipt_url: receiptProof,
      });

      if (res && res.data) {
        setTrip(res.data);
      } else {
        await fetchDetails();
      }
      setIsExpenseModalVisible(false);
      setExpenseAmount("");
      setExpenseDesc("");
      setExpenseReceiptUri(null);
      setExpenseReceiptKey(null);
      setExpenseError(null);
      Alert.alert(
        "Expense Recorded",
        `₹${numAmount.toLocaleString("en-IN")} logged under ${expenseType.toUpperCase()} with attached document proof.`
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        "Failed to record trip expense. Please check your connection.";
      Alert.alert("Expense Notice", typeof msg === "string" ? msg : JSON.stringify(msg));
    } finally {
      setIsSubmittingExpense(false);
    }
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
      case "closed":
      case "completed":
        return {
          bg: isDark ? "rgba(16, 185, 129, 0.2)" : "#DCFCE7",
          color: theme.tertiary,
          label: "CLOSED",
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

          {/* Active Trip Payout Notice (shown only when trip is not completed / closed) */}
          {!["completed", "closed"].includes(String(trip.status || "").toLowerCase()) && (
            <View
              style={[
                styles.earningsCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: isDark
                    ? "rgba(59, 130, 246, 0.3)"
                    : "rgba(59, 130, 246, 0.25)",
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
                              ? "rgba(59, 130, 246, 0.16)"
                              : "#EFF6FF",
                          },
                        ]}
                      >
                        <WalletPayoutIcon color={theme.primary} size={20} />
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
                          Credited at closure
                        </Text>
                      </View>
                    </View>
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
                    Your earnings will be calculated and credited directly to your driver wallet upon OTP verification at destination.
                  </Text>
                </View>
              </View>
            </View>
          )}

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
              <View style={styles.expensesHeaderRight}>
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
                {trip.status === "ongoing" && (
                  <Pressable
                    onPress={() => setIsExpenseModalVisible(true)}
                    style={[
                      styles.addExpenseHeaderBtn,
                      {
                        backgroundColor: isDark
                          ? "rgba(79, 70, 229, 0.2)"
                          : "#EEF2FF",
                        borderColor: theme.primary,
                      },
                    ]}
                    hitSlop={6}
                  >
                    <Text style={[styles.addExpenseHeaderBtnText, { color: theme.primary }]}>
                      + Add
                    </Text>
                  </Pressable>
                )}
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
                    {exp.receipt_url && (
                      <Pressable
                        onPress={() => {
                          setFullscreenImage({
                            uri: exp.receipt_url!,
                            title: `${(exp.expense_type || "Expense").toUpperCase()} Bill Receipt Proof`,
                          });
                        }}
                        style={styles.expenseReceiptViewBtn}
                        hitSlop={6}
                      >
                        <EyeIcon color={theme.primary} size={12} />
                        <Text style={[styles.expenseReceiptViewBtnText, { color: theme.primary }]}>
                          View Bill Proof
                        </Text>
                      </Pressable>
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
                  {trip.status === "assigned"
                    ? "Expenses (Toll, Fuel, Parking) can only be added once the trip is started."
                    : trip.status === "ongoing"
                    ? "No expenses logged yet. Tap below to log toll, fuel, or parking."
                    : "No expenses were recorded for this trip."}
                </Text>
              </View>
            )}

            {trip.status === "ongoing" && (
              <Pressable
                onPress={() => setIsExpenseModalVisible(true)}
                style={({ pressed }) => [
                  styles.addExpenseBottomBtn,
                  {
                    backgroundColor: isDark
                      ? "rgba(79, 70, 229, 0.12)"
                      : "#EEF2FF",
                    borderColor: theme.primary,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <ExpensesReceiptIcon color={theme.primary} size={16} />
                <Text style={[styles.addExpenseBottomBtnText, { color: theme.primary }]}>
                  + Log Trip Expense (Toll, Fuel, Parking)
                </Text>
              </Pressable>
            )}
          </View>

          {/* Action Section */}
          <View style={styles.actionSection}>
            {trip.status === "assigned" ? (
              <View style={styles.preTripContainer}>
                {/* Primary Start CTA Button: Snaps driver verification selfie & starts trip */}
                <Pressable
                  onPress={handleStartTrip}
                  disabled={isStarting || isUploadingSelfie}
                  style={({ pressed }) => [
                    styles.startTripBtn,
                    {
                      backgroundColor: theme.primary,
                      shadowColor: theme.primary,
                      shadowOpacity: 0.35,
                      shadowRadius: 8,
                      elevation: 4,
                    },
                    (pressed || isStarting || isUploadingSelfie) && {
                      opacity: 0.88,
                      transform: [{ scale: 0.99 }],
                    },
                  ]}
                >
                  {isStarting || isUploadingSelfie ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.startTripBtnText}>
                        Starting Trip...
                      </Text>
                    </View>
                  ) : (
                    <>
                      <PlayStartIcon color="#FFFFFF" size={18} />
                      <Text style={styles.startTripBtnText}>Start Trip</Text>
                    </>
                  )}
                </Pressable>
              </View>
            ) : trip.status === "ongoing" ? (
              <View style={{ gap: 12 }}>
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
                  <View style={styles.ongoingStatusTextWrap}>
                    <Text
                      style={[
                        styles.ongoingStatusText,
                        { color: theme.secondary },
                      ]}
                    >
                      Trip is in progress (Ongoing)
                    </Text>
                    {(trip.start_selfie_url || selfieUri) && (
                      <Pressable
                        onPress={() => {
                          const targetUri = selfieUri || resolvePreviewUri(trip.start_selfie_url) || trip.start_selfie_url!;
                          setFullscreenImage({
                            uri: targetUri,
                            title: "Pre-Trip Driver Selfie",
                          });
                        }}
                        style={styles.ongoingSelfieLink}
                        hitSlop={6}
                      >
                        <EyeIcon color={theme.secondary} size={14} />
                        <Text style={[styles.ongoingSelfieLinkText, { color: theme.secondary }]}>
                          View Pre-Trip Selfie
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>

                {/* Complete & Close Trip CTA */}
                <Pressable
                  onPress={() => setIsExpenseConfirmModalVisible(true)}
                  disabled={isClosing}
                  style={({ pressed }) => [
                    styles.closeTripBtn,
                    { backgroundColor: theme.tertiary },
                    (pressed || isClosing) && { opacity: 0.8 },
                  ]}
                >
                  {isClosing ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <ShieldCheckIcon color="#FFFFFF" size={20} />
                      <Text style={styles.closeTripBtnText}>Complete & Close Trip (OTP)</Text>
                    </>
                  )}
                </Pressable>
              </View>
            ) : (trip.status === "completed" || trip.status === "closed") ? (
              <View style={{ gap: 14 }}>
                {/* Completed Banner */}
                <View
                  style={[
                    styles.completedStatusBanner,
                    {
                      backgroundColor: isDark
                        ? "rgba(16, 185, 129, 0.18)"
                        : "#DCFCE7",
                      borderColor: theme.tertiary,
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                    },
                  ]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <ShieldCheckIcon color={theme.tertiary} size={20} />
                    <Text
                      style={[
                        styles.completedStatusText,
                        { color: theme.tertiary },
                      ]}
                    >
                      Trip Successfully Closed & Verified
                    </Text>
                  </View>
                  {trip.end_time && (
                    <Text
                      style={{
                        fontSize: 12,
                        color: theme.textSecondary,
                        marginTop: 4,
                      }}
                    >
                      Completed on {new Date(trip.end_time).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Text>
                  )}
                </View>

                {/* Automatic Driver Wallet Payout Card */}
                <View
                  style={[
                    styles.sectionCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      shadowColor: isDark ? "#000000" : "#0F172A",
                    },
                  ]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <WalletPayoutIcon color={theme.tertiary} size={20} />
                      <Text style={{ fontSize: 14, fontWeight: "700", color: theme.textPrimary }}>
                        Driver Wallet Payout
                      </Text>
                    </View>
                    <View
                      style={{
                        backgroundColor: isDark ? "rgba(16, 185, 129, 0.2)" : "#ECFDF5",
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 8,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: "700", color: theme.tertiary }}>
                        ✓ Finalized Payout
                      </Text>
                    </View>
                  </View>

                  <View style={{ marginBottom: 12 }}>
                    <Text style={{ fontSize: 26, fontWeight: "800", color: theme.tertiary, letterSpacing: -0.5 }}>
                      ₹{Number(trip.driver_share_amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </Text>
                    <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>
                      ✓ Automatically credited to your driver wallet upon closure
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => router.push("/(main)/wallet")}
                    style={({ pressed }) => [
                      styles.viewInWalletBtn,
                      { backgroundColor: theme.primary },
                      pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
                    ]}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "700", color: theme.onPrimary }}>
                      View in Wallet Balance →
                    </Text>
                  </Pressable>
                </View>

                {/* Trip Closure Dossier Card */}
                <View
                  style={[
                    styles.sectionCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      shadowColor: isDark ? "#000000" : "#0F172A",
                    },
                  ]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: theme.border }}>
                    <NotesFileIcon color={theme.primary} size={18} />
                    <Text style={{ fontSize: 14, fontWeight: "700", color: theme.textPrimary }}>
                      Trip Closure Report
                    </Text>
                  </View>

                  <View style={{ gap: 8 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={{ fontSize: 13, color: theme.textSecondary }}>Logged Route Expenses:</Text>
                      <Text style={{ fontSize: 13, fontWeight: "700", color: theme.textPrimary }}>
                        ₹{(trip.expenses || []).reduce((acc: number, curr: any) => acc + Number(curr.amount || 0), 0).toLocaleString("en-IN")}
                      </Text>
                    </View>

                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={{ fontSize: 13, color: theme.textSecondary }}>Transit Distance:</Text>
                      <Text style={{ fontSize: 13, fontWeight: "600", color: theme.textPrimary }}>
                        {trip.estimated_distance_km ? `${trip.estimated_distance_km} km` : "--"}
                      </Text>
                    </View>

                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={{ fontSize: 13, color: theme.textSecondary }}>Delivery Proof:</Text>
                      <Text style={{ fontSize: 13, fontWeight: "600", color: theme.tertiary }}>
                        ✓ Verified via OTP
                      </Text>
                    </View>
                  </View>

                  {/* Verification Proofs Preview */}
                  {(trip.start_selfie_url || trip.closure_selfie_url) && (
                    <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.border }}>
                      <Text style={{ fontSize: 12, fontWeight: "600", color: theme.textSecondary, marginBottom: 8 }}>
                        VERIFICATION PHOTOS
                      </Text>
                      <View style={{ flexDirection: "row", gap: 10 }}>
                        {trip.start_selfie_url && (
                          <Pressable
                            onPress={() => setFullscreenImage({ uri: resolvePreviewUri(trip.start_selfie_url) || trip.start_selfie_url!, title: "Pre-Trip Driver Selfie" })}
                            style={{ flex: 1, borderRadius: 10, overflow: "hidden", borderWidth: 1, borderColor: theme.border }}
                          >
                            <Image
                              source={{ uri: resolvePreviewUri(trip.start_selfie_url) || trip.start_selfie_url }}
                              style={{ width: "100%", height: 80, backgroundColor: "rgba(0,0,0,0.1)" }}
                              resizeMode="cover"
                            />
                            <View style={{ padding: 4, backgroundColor: theme.surface, alignItems: "center" }}>
                              <Text style={{ fontSize: 10, fontWeight: "600", color: theme.textSecondary }}>Pre-Trip Selfie</Text>
                            </View>
                          </Pressable>
                        )}
                        {trip.closure_selfie_url && (
                          <Pressable
                            onPress={() => setFullscreenImage({ uri: resolvePreviewUri(trip.closure_selfie_url) || trip.closure_selfie_url!, title: "Closure Delivery Proof" })}
                            style={{ flex: 1, borderRadius: 10, overflow: "hidden", borderWidth: 1, borderColor: theme.border }}
                          >
                            <Image
                              source={{ uri: resolvePreviewUri(trip.closure_selfie_url) || trip.closure_selfie_url }}
                              style={{ width: "100%", height: 80, backgroundColor: "rgba(0,0,0,0.1)" }}
                              resizeMode="cover"
                            />
                            <View style={{ padding: 4, backgroundColor: theme.surface, alignItems: "center" }}>
                              <Text style={{ fontSize: 10, fontWeight: "600", color: theme.textSecondary }}>Closure Proof</Text>
                            </View>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  )}
                </View>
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

      {/* D-09 Expense Confirmation Modal (Prior to OTP entry) */}
      <Modal
        visible={isExpenseConfirmModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent={true}
        onRequestClose={() => setIsExpenseConfirmModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalBackdrop}
        >
          <View
            style={[
              styles.actionModalSheet,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                maxHeight: "92%",
                borderRadius: 24,
                paddingHorizontal: 20,
                paddingTop: 12,
                paddingBottom: 22,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.35,
                shadowRadius: 20,
                elevation: 10,
              },
            ]}
          >
            {/* Sheet Handle */}
            <View
              style={{
                width: 38,
                height: 4,
                borderRadius: 2,
                backgroundColor: isDark ? "rgba(255, 255, 255, 0.2)" : "rgba(0, 0, 0, 0.15)",
                alignSelf: "center",
                marginBottom: 16,
              }}
            />

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 16 }}
            >
              {/* Header with Icon + Title + Pill + Close */}
              <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, marginRight: 10 }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      backgroundColor: (trip?.expenses && trip.expenses.length > 0)
                        ? (isDark ? "rgba(16, 185, 129, 0.18)" : "#ECFDF5")
                        : (isDark ? "rgba(245, 158, 11, 0.18)" : "#FFFBEB"),
                      alignItems: "center",
                      justifyContent: "center",
                      borderWidth: 1,
                      borderColor: (trip?.expenses && trip.expenses.length > 0)
                        ? (isDark ? "rgba(16, 185, 129, 0.35)" : "#A7F3D0")
                        : (isDark ? "rgba(245, 158, 11, 0.35)" : "#FDE68A"),
                    }}
                  >
                    <ExpensesReceiptIcon
                      color={(trip?.expenses && trip.expenses.length > 0) ? theme.tertiary : "#F59E0B"}
                      size={22}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <Text style={{ fontSize: 18, fontWeight: "800", color: theme.textPrimary, letterSpacing: -0.2 }}>
                        {(trip?.expenses && trip.expenses.length > 0) ? "Route Expenses" : "Expense Check"}
                      </Text>
                      <View
                        style={{
                          paddingHorizontal: 7,
                          paddingVertical: 2,
                          borderRadius: 6,
                          backgroundColor: isDark ? "rgba(99, 102, 241, 0.18)" : "#EEF2FF",
                        }}
                      >
                        <Text style={{ fontSize: 10, fontWeight: "700", color: theme.primary, letterSpacing: 0.5 }}>
                          D-09
                        </Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>
                      Pre-closure delivery verification
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => setIsExpenseConfirmModalVisible(false)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.05)",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                  hitSlop={8}
                >
                  <Text style={{ fontSize: 14, fontWeight: "700", color: theme.textSecondary }}>✕</Text>
                </Pressable>
              </View>

              {/* BODY: Case A: When driver HAS logged expenses */}
              {trip?.expenses && trip.expenses.length > 0 ? (
                <>
                  {/* Hero Amount Showcase */}
                  <View
                    style={{
                      borderRadius: 16,
                      padding: 16,
                      backgroundColor: isDark ? "rgba(16, 185, 129, 0.12)" : "#ECFDF5",
                      borderWidth: 1,
                      borderColor: isDark ? "rgba(16, 185, 129, 0.3)" : "#A7F3D0",
                    }}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <Text style={{ fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, color: isDark ? "#6EE7B7" : "#065F46" }}>
                        Total Logged Expenses
                      </Text>
                      <View
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 12,
                          backgroundColor: isDark ? "rgba(16, 185, 129, 0.25)" : "#D1FAE5",
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: "700", color: theme.tertiary }}>
                          {trip.expenses.length} Receipt{trip.expenses.length > 1 ? "s" : ""}
                        </Text>
                      </View>
                    </View>

                    <Text style={{ fontSize: 32, fontWeight: "900", color: theme.tertiary, marginTop: 6, letterSpacing: -0.5 }}>
                      ₹{trip.expenses.reduce((sum, exp) => sum + (Number(exp.amount) || 0), 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </Text>
                  </View>

                  {/* Itemized List */}
                  <View style={{ gap: 8, maxHeight: 190 }}>
                    <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                      <View style={{ gap: 6 }}>
                        {trip.expenses.map((exp, index) => (
                          <View
                            key={exp.id || index}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "space-between",
                              paddingVertical: 10,
                              paddingHorizontal: 12,
                              borderRadius: 12,
                              backgroundColor: theme.background,
                              borderWidth: 1,
                              borderColor: theme.border,
                            }}
                          >
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, marginRight: 10 }}>
                              <View
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: 8,
                                  backgroundColor: isDark ? "rgba(255, 255, 255, 0.06)" : "#F1F5F9",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                <Text style={{ fontSize: 14 }}>
                                  {exp.expense_type === "toll" ? "🛣️" : exp.expense_type === "fuel" ? "⛽" : exp.expense_type === "parking" ? "🅿️" : "🧾"}
                                </Text>
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 13, fontWeight: "700", color: theme.textPrimary, textTransform: "capitalize" }}>
                                  {exp.expense_type}
                                </Text>
                                {exp.description ? (
                                  <Text style={{ fontSize: 11, color: theme.textSecondary, marginTop: 1 }} numberOfLines={1}>
                                    {exp.description}
                                  </Text>
                                ) : null}
                              </View>
                            </View>

                            <Text style={{ fontSize: 15, fontWeight: "800", color: theme.textPrimary }}>
                              ₹{Number(exp.amount).toFixed(2)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </ScrollView>
                  </View>

                  {/* Warning Notice */}
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "flex-start",
                      gap: 10,
                      padding: 12,
                      borderRadius: 12,
                      backgroundColor: isDark ? "rgba(245, 158, 11, 0.1)" : "#FFFBEB",
                      borderWidth: 1,
                      borderColor: isDark ? "rgba(245, 158, 11, 0.25)" : "#FDE68A",
                    }}
                  >
                    <Text style={{ fontSize: 16 }}>⚠️</Text>
                    <Text style={{ fontSize: 12, color: isDark ? "#FCD34D" : "#92400E", flex: 1, lineHeight: 17, fontWeight: "500" }}>
                      Once you proceed to enter the client OTP, no additional route expenses can be claimed or reimbursed for this trip.
                    </Text>
                  </View>

                  {/* Stacked Modern Buttons */}
                  <View style={{ gap: 10, marginTop: 4 }}>
                    <Pressable
                      onPress={() => {
                        setIsExpenseConfirmModalVisible(false);
                        setIsCloseModalVisible(true);
                      }}
                      style={({ pressed }) => [
                        {
                          height: 52,
                          borderRadius: 14,
                          backgroundColor: theme.tertiary,
                          alignItems: "center",
                          justifyContent: "center",
                          flexDirection: "row",
                          gap: 8,
                          shadowColor: theme.tertiary,
                          shadowOpacity: 0.3,
                          shadowRadius: 8,
                          shadowOffset: { width: 0, height: 4 },
                          elevation: 3,
                        },
                        pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
                      ]}
                    >
                      <ShieldCheckIcon color="#FFFFFF" size={19} />
                      <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "800" }}>
                        Confirm &amp; Enter Closing OTP →
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        setIsExpenseConfirmModalVisible(false);
                        setIsExpenseModalVisible(true);
                      }}
                      style={({ pressed }) => [
                        {
                          height: 48,
                          borderRadius: 14,
                          backgroundColor: isDark ? "rgba(255, 255, 255, 0.06)" : "#F8FAFC",
                          borderWidth: 1.5,
                          borderColor: theme.border,
                          alignItems: "center",
                          justifyContent: "center",
                        },
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <Text style={{ color: theme.textPrimary, fontSize: 14, fontWeight: "700" }}>
                        + Add Another Expense
                      </Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <>
                  {/* BODY: Case B: Zero Expenses Logged (Interactive & Visual) */}
                  <View
                    style={{
                      borderRadius: 18,
                      padding: 18,
                      backgroundColor: isDark ? "rgba(245, 158, 11, 0.08)" : "#FFFBEB",
                      borderWidth: 1.5,
                      borderColor: isDark ? "rgba(245, 158, 11, 0.3)" : "#FDE68A",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <View
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 26,
                        backgroundColor: isDark ? "rgba(245, 158, 11, 0.2)" : "#FEF3C7",
                        alignItems: "center",
                        justifyContent: "center",
                        marginBottom: 2,
                      }}
                    >
                      <Text style={{ fontSize: 24 }}>🧾</Text>
                    </View>

                    <Text style={{ fontSize: 17, fontWeight: "800", color: isDark ? "#FCD34D" : "#92400E", textAlign: "center" }}>
                      No expenses logged for this trip!
                    </Text>

                    <Text style={{ fontSize: 13, color: isDark ? "#E2E8F0" : "#475569", textAlign: "center", lineHeight: 19 }}>
                      Did you incur any out-of-pocket costs during this route that need reimbursement?
                    </Text>

                    {/* Quick Category Chips Strip */}
                    <View style={{ flexDirection: "row", gap: 8, marginTop: 4, flexWrap: "wrap", justifyContent: "center" }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 20, backgroundColor: isDark ? "rgba(255, 255, 255, 0.08)" : "#FFFFFF", borderWidth: 1, borderColor: isDark ? "rgba(255, 255, 255, 0.12)" : "#E2E8F0" }}>
                        <Text style={{ fontSize: 13 }}>🛣️</Text>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: theme.textPrimary }}>Toll Booths</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 20, backgroundColor: isDark ? "rgba(255, 255, 255, 0.08)" : "#FFFFFF", borderWidth: 1, borderColor: isDark ? "rgba(255, 255, 255, 0.12)" : "#E2E8F0" }}>
                        <Text style={{ fontSize: 13 }}>⛽</Text>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: theme.textPrimary }}>Fuel</Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 20, backgroundColor: isDark ? "rgba(255, 255, 255, 0.08)" : "#FFFFFF", borderWidth: 1, borderColor: isDark ? "rgba(255, 255, 255, 0.12)" : "#E2E8F0" }}>
                        <Text style={{ fontSize: 13 }}>🅿️</Text>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: theme.textPrimary }}>Parking</Text>
                      </View>
                    </View>
                  </View>

                  {/* Informational Lock Callout */}
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      paddingVertical: 10,
                      paddingHorizontal: 14,
                      borderRadius: 12,
                      backgroundColor: theme.background,
                      borderWidth: 1,
                      borderColor: theme.border,
                    }}
                  >
                    <Text style={{ fontSize: 15 }}>🔒</Text>
                    <Text style={{ fontSize: 12, color: theme.textSecondary, flex: 1, lineHeight: 17 }}>
                      Entering the client OTP will <Text style={{ fontWeight: "700", color: theme.textPrimary }}>permanently close</Text> expense submissions.
                    </Text>
                  </View>

                  {/* Stacked Action Buttons (Spacious, Clear Hierarchy, No Text Overflow!) */}
                  <View style={{ gap: 10, marginTop: 4 }}>
                    {/* Primary Option: Log Expense */}
                    <Pressable
                      onPress={() => {
                        setIsExpenseConfirmModalVisible(false);
                        setIsExpenseModalVisible(true);
                      }}
                      style={({ pressed }) => [
                        {
                          height: 52,
                          borderRadius: 14,
                          backgroundColor: theme.primary,
                          alignItems: "center",
                          justifyContent: "center",
                          flexDirection: "row",
                          gap: 8,
                          shadowColor: theme.primary,
                          shadowOpacity: 0.35,
                          shadowRadius: 8,
                          shadowOffset: { width: 0, height: 4 },
                          elevation: 3,
                        },
                        pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
                      ]}
                    >
                      <CameraIcon color="#FFFFFF" size={18} />
                      <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "800" }}>
                        + Log Route Expense Receipt
                      </Text>
                    </Pressable>

                    {/* Secondary Option: Confirm Zero & Enter OTP */}
                    <Pressable
                      onPress={() => {
                        setIsZeroExpensesConfirmed(true);
                        setIsExpenseConfirmModalVisible(false);
                        setIsCloseModalVisible(true);
                      }}
                      style={({ pressed }) => [
                        {
                          height: 48,
                          borderRadius: 14,
                          backgroundColor: isDark ? "rgba(16, 185, 129, 0.12)" : "#ECFDF5",
                          borderWidth: 1.5,
                          borderColor: theme.tertiary,
                          alignItems: "center",
                          justifyContent: "center",
                          flexDirection: "row",
                          gap: 6,
                        },
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <Text style={{ color: theme.tertiary, fontSize: 14, fontWeight: "700" }}>
                        I Have ₹0 Expenses — Enter OTP →
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Complete & Close Trip Modal (DRV-204) */}
      <Modal
        visible={isCloseModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent={true}
        onRequestClose={() => setIsCloseModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalBackdrop}
        >
          <View
            style={[
              styles.actionModalSheet,
              { backgroundColor: theme.surface, borderColor: theme.border, maxHeight: "90%" },
            ]}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 14 }}
            >
              <View style={styles.modalSheetHeader}>
                <View style={styles.modalHeaderTitleWrap}>
                  <Text style={[styles.modalSheetTitle, { color: theme.textPrimary }]}>
                    Complete & Close Trip
                  </Text>
                  <Text style={[styles.modalSheetSubtitle, { color: theme.textSecondary }]}>
                    Enter the 6-digit closing OTP provided by the client/passenger to finish transit.
                  </Text>
                </View>
                <Pressable
                  onPress={() => setIsCloseModalVisible(false)}
                  style={styles.modalCloseIconBtn}
                  hitSlop={8}
                >
                  <Text style={[styles.modalCloseX, { color: theme.textSecondary }]}>✕</Text>
                </Pressable>
              </View>

              {/* Render ONLY in local dev builds when explicitly enabled via env */}
              {__DEV__ && process.env.EXPO_PUBLIC_SHOW_DEBUG_OTP === "true" && (
                <View
                  style={[
                    styles.demoOtpHintBox,
                    {
                      backgroundColor: isDark ? "rgba(79, 70, 229, 0.15)" : "#EEF2FF",
                      borderColor: theme.primary,
                    },
                  ]}
                >
                  <Text style={[styles.demoOtpHintText, { color: theme.primary }]}>
                    [DEV ONLY] Fallback OTP: 123456
                  </Text>
                </View>
              )}

              {/* Official PRD Workflow Instruction */}
              <View
                style={[
                  styles.otpInstructionBox,
                  {
                    backgroundColor: isDark ? "rgba(79, 70, 229, 0.10)" : "#F0F4FF",
                    borderColor: isDark ? "rgba(79, 70, 229, 0.3)" : "#C7D2FE",
                  },
                ]}
              >
                <Text style={styles.otpInstructionIcon}>🔐</Text>
                <Text style={[styles.otpInstructionText, { color: theme.textSecondary }]}>
                  Please ask the destination client/partner for the 6-digit delivery closing code shown on their portal tracking screen.
                </Text>
              </View>

              <View style={styles.otpInputWrap}>
                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                  6-Digit Closing OTP
                </Text>
                <TextInput
                  style={[
                    styles.otpInput,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                      color: theme.textPrimary,
                    },
                  ]}
                  placeholder="• • • • • •"
                  placeholderTextColor={theme.textSecondary || "#94A3B8"}
                  value={closeOtp}
                  onChangeText={setCloseOtp}
                  keyboardType="number-pad"
                  maxLength={6}
                  textAlign="center"
                />
              </View>

              <View
                style={[
                  styles.modalPayoutNotice,
                  {
                    backgroundColor: isDark ? "rgba(16, 185, 129, 0.12)" : "#ECFDF5",
                    borderColor: theme.tertiary,
                  },
                ]}
              >
                <Text style={[styles.modalPayoutNoticeText, { color: theme.tertiary }]}>
                  ✓ Upon OTP verification, trip status transitions to Closed and driver earnings are calculated automatically.
                </Text>
              </View>

              <View style={styles.modalBtnRow}>
                <Pressable
                  onPress={() => setIsCloseModalVisible(false)}
                  disabled={isClosing}
                  style={[
                    styles.modalSecondaryBtn,
                    { borderColor: theme.border, backgroundColor: theme.background },
                  ]}
                >
                  <Text style={[styles.modalSecondaryBtnText, { color: theme.textPrimary }]}>
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleCloseTrip}
                  disabled={isClosing || closeOtp.trim().length !== 6}
                  style={[
                    styles.modalPrimaryBtn,
                    {
                      backgroundColor:
                        closeOtp.trim().length === 6 ? theme.tertiary : (isDark ? "#334155" : "#94A3B8"),
                    },
                  ]}
                >
                  {isClosing ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.modalPrimaryBtnText}>Verify OTP & Complete</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Add Expense Modal with Mandatory Bill/Receipt Upload */}
      <Modal
        visible={isExpenseModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent={true}
        onRequestClose={() => {
          setIsExpenseModalVisible(false);
          setExpenseError(null);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalBackdrop}
        >
          <View
            style={[
              styles.actionModalSheet,
              { backgroundColor: theme.surface, borderColor: theme.border, maxHeight: "90%" },
            ]}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 14 }}
            >
              <View style={styles.modalSheetHeader}>
                <View style={styles.modalHeaderTitleWrap}>
                  <Text style={[styles.modalSheetTitle, { color: theme.textPrimary }]}>
                    Log Trip Expense
                  </Text>
                  <Text style={[styles.modalSheetSubtitle, { color: theme.textSecondary }]}>
                    Submit toll, parking, or operational receipts incurred during this trip.
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    setIsExpenseModalVisible(false);
                    setExpenseError(null);
                  }}
                  style={styles.modalCloseIconBtn}
                  hitSlop={8}
                >
                  <Text style={[styles.modalCloseX, { color: theme.textSecondary }]}>✕</Text>
                </Pressable>
              </View>

              {/* Expense Type Chips */}
              <View style={styles.categoryChipsSection}>
                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                  Expense Category
                </Text>
                <View style={styles.categoryChipsRow}>
                  {(
                    [
                      { id: "toll", label: "Toll / Fastag" },
                      { id: "parking", label: "Parking" },
                      { id: "fuel", label: "Fuel" },
                      { id: "other", label: "Other" },
                    ] as const
                  ).map((cat) => {
                    const isSelected = expenseType === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => setExpenseType(cat.id)}
                        style={[
                          styles.categoryChip,
                          {
                            backgroundColor: isSelected
                              ? theme.primary
                              : isDark
                              ? "rgba(255,255,255,0.05)"
                              : "#F1F5F9",
                            borderColor: isSelected ? theme.primary : theme.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.categoryChipText,
                            { color: isSelected ? "#FFFFFF" : theme.textPrimary },
                          ]}
                        >
                          {cat.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Expense Amount */}
              <View style={{ gap: 6 }}>
                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                  Amount (₹) *
                </Text>
                <TextInput
                  style={[
                    styles.modalTextInput,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                      color: theme.textPrimary,
                    },
                  ]}
                  placeholder="e.g. 150"
                  placeholderTextColor={theme.textSecondary || "#94A3B8"}
                  value={expenseAmount}
                  onChangeText={(text) => {
                    setExpenseAmount(text);
                    if (expenseError) setExpenseError(null);
                  }}
                  keyboardType="numeric"
                />
              </View>

              {/* Optional Description */}
              <View style={{ gap: 6 }}>
                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                  Description / Notes (Optional)
                </Text>
                <TextInput
                  style={[
                    styles.modalTextInput,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                      color: theme.textPrimary,
                    },
                  ]}
                  placeholder="e.g. Airport toll plaza receipt"
                  placeholderTextColor={theme.textSecondary || "#94A3B8"}
                  value={expenseDesc}
                  onChangeText={setExpenseDesc}
                />
              </View>

              {/* Bill & Document Submitting Option (Required) */}
              <View style={{ gap: 6 }}>
                <View style={styles.inputLabelRow}>
                  <Text style={[styles.inputLabel, { color: theme.textPrimary }]}>
                    Bill / Receipt Proof <Text style={{ color: theme.danger }}>*</Text>
                  </Text>
                  <Text style={[styles.inputSubLabel, { color: theme.textSecondary }]}>
                    (Required for reimbursement)
                  </Text>
                </View>

                {expenseReceiptUri || expenseReceiptKey ? (
                  <View
                    style={[
                      styles.receiptPreviewCard,
                      {
                        backgroundColor: isDark ? "rgba(255, 255, 255, 0.04)" : "#F8FAFC",
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() => {
                        setFullscreenImage({
                          uri: expenseReceiptUri || expenseReceiptKey!,
                          title: "Expense Receipt Proof",
                        });
                      }}
                      style={styles.receiptThumbWrap}
                    >
                      <Image
                        source={{ uri: expenseReceiptUri || expenseReceiptKey! }}
                        style={styles.receiptThumbnail}
                        resizeMode="cover"
                      />
                      <View style={styles.receiptInspectOverlay}>
                        <EyeIcon color="#FFFFFF" size={13} />
                      </View>
                    </Pressable>

                    <View style={styles.receiptMetaCol}>
                      <View
                        style={[
                          styles.receiptAttachedBadge,
                          { backgroundColor: isDark ? "rgba(16, 185, 129, 0.2)" : "#DCFCE7" },
                        ]}
                      >
                        <Text style={[styles.receiptAttachedBadgeText, { color: theme.tertiary }]}>
                          ✓ Bill Document Attached
                        </Text>
                      </View>
                      <View style={styles.receiptActionsRow}>
                        <Pressable
                          onPress={() => handlePickExpenseReceipt("camera")}
                          disabled={isUploadingReceipt}
                          style={styles.receiptActionLink}
                          hitSlop={4}
                        >
                          <Text style={[styles.receiptActionLinkText, { color: theme.primary }]}>
                            Retake
                          </Text>
                        </Pressable>
                        <Text style={{ color: theme.textMuted || "#94A3B8" }}>•</Text>
                        <Pressable
                          onPress={() => {
                            setExpenseReceiptUri(null);
                            setExpenseReceiptKey(null);
                          }}
                          disabled={isUploadingReceipt}
                          style={styles.receiptActionLink}
                          hitSlop={4}
                        >
                          <Text style={[styles.receiptActionLinkText, { color: theme.danger }]}>
                            Remove
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                ) : (
                  <View style={{ gap: 8 }}>
                    <View style={styles.docUploadBtnRow}>
                      <Pressable
                        onPress={() => handlePickExpenseReceipt("camera")}
                        disabled={isUploadingReceipt}
                        style={({ pressed }) => [
                          styles.docUploadBtn,
                          {
                            backgroundColor: isDark ? "rgba(79, 70, 229, 0.12)" : "#EEF2FF",
                            borderColor: theme.primary,
                          },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <CameraIcon color={theme.primary} size={18} />
                        <Text style={[styles.docUploadBtnText, { color: theme.primary }]}>
                          Take Photo
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => handlePickExpenseReceipt("library")}
                        disabled={isUploadingReceipt}
                        style={({ pressed }) => [
                          styles.docUploadBtn,
                          {
                            backgroundColor: isDark ? "rgba(2, 132, 199, 0.12)" : "#E0F2FE",
                            borderColor: theme.secondary,
                          },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <NotesFileIcon color={theme.secondary} size={18} />
                        <Text style={[styles.docUploadBtnText, { color: theme.secondary }]}>
                          Upload File / Bill
                        </Text>
                      </Pressable>
                    </View>

                    {isUploadingReceipt && (
                      <View style={styles.uploadingInlineRow}>
                        <ActivityIndicator size="small" color={theme.primary} />
                        <Text style={[styles.uploadingInlineText, { color: theme.primary }]}>
                          Uploading receipt document to cloud storage...
                        </Text>
                      </View>
                    )}
                  </View>
                )}

                {expenseError && (
                  <Text style={[styles.expenseFieldErrorText, { color: theme.danger }]}>
                    ⚠ {expenseError}
                  </Text>
                )}
              </View>

              <View style={styles.modalBtnRow}>
                <Pressable
                  onPress={() => {
                    setIsExpenseModalVisible(false);
                    setExpenseError(null);
                  }}
                  disabled={isSubmittingExpense}
                  style={[
                    styles.modalSecondaryBtn,
                    { borderColor: theme.border, backgroundColor: theme.background },
                  ]}
                >
                  <Text style={[styles.modalSecondaryBtnText, { color: theme.textPrimary }]}>
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleAddExpense}
                  disabled={isSubmittingExpense}
                  style={[
                    styles.modalPrimaryBtn,
                    {
                      backgroundColor:
                        expenseAmount.trim() && (expenseReceiptUri || expenseReceiptKey)
                          ? theme.primary
                          : isDark
                          ? "#334155"
                          : "#94A3B8",
                    },
                  ]}
                >
                  {isSubmittingExpense ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.modalPrimaryBtnText}>Record Expense</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Full Screen Image Modal */}
      {fullscreenImage && (
        <FullScreenImageModal
          visible={Boolean(fullscreenImage)}
          imageUrl={fullscreenImage.uri}
          title={fullscreenImage.title}
          onClose={() => setFullscreenImage(null)}
        />
      )}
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
  sectionCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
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
  expensesHeaderRight: {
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
  viewInWalletBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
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

  /* Pre-Trip Selfie & Verification Card Styles */
  preTripContainer: {
    gap: 12,
  },
  selfieCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
  },
  selfieHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  selfieIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  selfieHeaderTextWrap: {
    flex: 1,
  },
  selfieTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  selfieSubtitle: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: "500",
  },
  selfiePreviewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(100, 116, 139, 0.15)",
  },
  selfieImgThumbWrap: {
    position: "relative",
    width: 64,
    height: 64,
    borderRadius: 12,
    overflow: "hidden",
  },
  selfieThumbnail: {
    width: 64,
    height: 64,
    borderRadius: 12,
  },
  selfieInspectOverlay: {
    position: "absolute",
    right: 4,
    bottom: 4,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    borderRadius: 8,
    padding: 3,
  },
  selfiePreviewDetails: {
    flex: 1,
    gap: 6,
  },
  selfieStatusPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  selfieStatusPillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  selfieRetakeBtn: {
    alignSelf: "flex-start",
  },
  selfieRetakeBtnText: {
    fontSize: 13,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  selfieActionBox: {
    marginTop: 12,
    gap: 10,
  },
  selfieInstructionText: {
    fontSize: 12,
    lineHeight: 18,
  },
  selfieCaptureBtn: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  selfieCaptureBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  ongoingStatusTextWrap: {
    flex: 1,
    gap: 4,
  },
  ongoingSelfieLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  ongoingSelfieLinkText: {
    fontSize: 12,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  addExpenseHeaderBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  addExpenseHeaderBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  addExpenseBottomBtn: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  addExpenseBottomBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  closeTripBtn: {
    height: 52,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  closeTripBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  modalSheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  modalHeaderTitleWrap: {
    flex: 1,
    gap: 4,
    paddingRight: 8,
  },
  modalSheetTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  modalSheetSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  modalCloseIconBtn: {
    padding: 4,
  },
  modalCloseX: {
    fontSize: 18,
    fontWeight: "600",
  },
  demoOtpHintBox: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  demoOtpHintText: {
    fontSize: 12,
    fontWeight: "600",
  },
  otpInstructionBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  otpInstructionIcon: {
    fontSize: 16,
  },
  otpInstructionText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "500",
  },
  otpInputWrap: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  otpInput: {
    height: 56,
    borderRadius: 12,
    borderWidth: 1.5,
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: 8,
    paddingHorizontal: 16,
  },
  modalPayoutNotice: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  modalPayoutNoticeText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "500",
  },
  modalBtnRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  modalSecondaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSecondaryBtnText: {
    fontSize: 14,
    fontWeight: "600",
  },
  modalPrimaryBtn: {
    flex: 2,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  modalPrimaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  categoryChipsSection: {
    gap: 8,
  },
  categoryChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  modalTextInput: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  actionModalSheet: {
    width: "100%",
    maxWidth: 440,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    overflow: "hidden",
  },
  inputLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  inputSubLabel: {
    fontSize: 11,
    fontWeight: "500",
  },
  receiptPreviewCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  receiptThumbWrap: {
    position: "relative",
    width: 60,
    height: 60,
    borderRadius: 10,
    overflow: "hidden",
  },
  receiptThumbnail: {
    width: 60,
    height: 60,
    borderRadius: 10,
  },
  receiptInspectOverlay: {
    position: "absolute",
    right: 4,
    bottom: 4,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 6,
    padding: 3,
  },
  receiptMetaCol: {
    flex: 1,
    gap: 6,
  },
  receiptAttachedBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  receiptAttachedBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  receiptActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  receiptActionLink: {
    paddingVertical: 2,
  },
  receiptActionLinkText: {
    fontSize: 12,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  docUploadBtnRow: {
    flexDirection: "row",
    gap: 10,
  },
  docUploadBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  docUploadBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  uploadingInlineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
  },
  uploadingInlineText: {
    fontSize: 12,
    fontWeight: "600",
  },
  expenseFieldErrorText: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  expenseReceiptViewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
    alignSelf: "flex-start",
  },
  expenseReceiptViewBtnText: {
    fontSize: 11,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
});
