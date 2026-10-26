import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  RefreshControl,
  Pressable,
  ActivityIndicator,
  TextInput,
  Alert,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { AppHeader } from "../../components/common/AppHeader";
import { TripsTruckIcon } from "../../components/common/DashboardIcons";
import {
  BuildingIcon,
  WalletPayoutIcon,
  ChevronRightIcon,
  CalendarClockIcon,
  LayersFilterIcon,
  LiveRadarIcon,
  CheckmarkDoubleIcon,
  ClockPendingIcon,
  SearchInputIcon,
  CloseCircleClearIcon,
  ArrowRightSlimIcon,
  MapPinPickupIcon,
  FlagDestinationIcon,
  CarFrontIcon,
} from "../../components/trip/TripIcons";
import { VerificationStatusGate } from "../../components/common/VerificationStatusGate";
import { useKycStore } from "../../store/kyc.store";
import { useAuthStore } from "../../store/auth.store";
import { getDriverTrips } from "../../services/trip.service";
import type { Trip, TripStatus } from "../../types/trip";

type FilterKey = "all" | "ongoing" | "assigned" | "completed";

export default function TripsScreen() {
  const router = useRouter();
  const { theme, isDark } = useTheme();

  const kycState = useKycStore((state) => state.kycState);
  const fetchKycState = useKycStore((state) => state.fetchKycState);
  const authUser = useAuthStore((state) => state.user);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<FilterKey>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(
    async (refresh = false, silent = false) => {
      if (refresh) {
        setIsRefreshing(true);
      } else if (!silent) {
        setIsLoading(true);
      }
      setError(null);

      try {
        // 1. Fetch KYC Verification status (skips API call if active or cached in RAM)
        const currentKyc = await fetchKycState(refresh);

        const isVerified =
          currentKyc?.status === "active" ||
          kycState?.status === "active" ||
          authUser?.kyc_status === "active";

        // 2. Fetch driver's dynamic assigned trips (DRV-201)
        if (isVerified) {
          const tripsRes = await getDriverTrips();
          if (tripsRes && Array.isArray(tripsRes.data)) {
            setTrips(tripsRes.data);
          }
        }
      } catch (err: any) {
        console.warn("Failed to fetch trips:", err);
        setError(
          err?.response?.data?.message ||
            "Could not retrieve assigned trips. Please pull to refresh."
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [fetchKycState, kycState?.status, authUser?.kyc_status]
  );

  // Automatically refresh whenever screen comes into focus (e.g. returning from TripDetailsScreen)
  useFocusEffect(
    useCallback(() => {
      fetchData(false, trips.length > 0);
    }, [fetchData, trips.length])
  );

  const isVerifiedActive =
    kycState?.status === "active" || authUser?.kyc_status === "active";

  /**
   * Human-friendly date and time formatter.
   * Transforms raw database ISO strings and "14:36:00" timestamps into "15 Oct 2026 • 02:36 PM"
   */
  const formatTripDisplayDateTime = (trip: Trip) => {
    // 1. If explicit requested_date is present
    if (trip.requested_date) {
      let datePart = trip.requested_date;
      try {
        const d = new Date(trip.requested_date);
        if (!isNaN(d.getTime())) {
          datePart = d.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          });
        }
      } catch {}

      let timePart = "";
      if (trip.requested_time) {
        const parts = String(trip.requested_time).split(":");
        if (parts.length >= 2) {
          let h = parseInt(parts[0], 10);
          const m = parts[1];
          const ampm = h >= 12 ? "PM" : "AM";
          h = h % 12 || 12;
          timePart = `${String(h).padStart(2, "0")}:${m} ${ampm}`;
        } else {
          timePart = String(trip.requested_time);
        }
      }

      return timePart ? `${datePart} • ${timePart}` : datePart;
    }

    // 2. Fallback to scheduled_at
    if (trip.scheduled_at) {
      try {
        const d = new Date(trip.scheduled_at);
        if (!isNaN(d.getTime())) {
          const datePart = d.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          });
          const timePart = d.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          });
          return `${datePart} • ${timePart}`;
        }
      } catch {}
    }

    // 3. Fallback to created_at
    if (trip.created_at) {
      try {
        const d = new Date(trip.created_at);
        if (!isNaN(d.getTime())) {
          const datePart = d.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          });
          const timePart = d.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          });
          return `${datePart} • ${timePart}`;
        }
      } catch {}
    }

    return "Scheduled Dispatch";
  };

  /**
   * Parses address into a prominent primary city/locality and secondary details line
   */
  const parseLocationDisplay = (rawLoc?: string | null) => {
    if (!rawLoc || !rawLoc.trim()) {
      return { main: "Location not specified", sub: "" };
    }
    const parts = rawLoc.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length <= 1) {
      return { main: parts[0] || rawLoc, sub: "" };
    }
    // Main is first 2 elements (e.g. 'Kannur, Kerala')
    const main = parts.slice(0, Math.min(2, parts.length)).join(", ");
    // Sub is the rest (e.g. '670004, India')
    const sub = parts.slice(Math.min(2, parts.length)).join(", ");
    return { main, sub };
  };

  /**
   * Status styling with clear contrast, glowing borders, and action hints
   */
  const getStatusBadge = (status: TripStatus | string) => {
    const s = String(status || "").toLowerCase();
    switch (s) {
      case "assigned":
        return {
          label: "ASSIGNED",
          color: isDark ? "#A5B4FC" : "#4338CA",
          bg: isDark ? "rgba(99, 102, 241, 0.22)" : "#EEF2FF",
          border: isDark ? "rgba(129, 140, 248, 0.35)" : "#C7D2FE",
          accentColor: "#6366F1",
          actionText: "Start Trip",
          actionBg: theme.primary,
        };
      case "ongoing":
        return {
          label: "LIVE ONGOING",
          color: isDark ? "#38BDF8" : "#0284C7",
          bg: isDark ? "rgba(2, 132, 199, 0.22)" : "#E0F2FE",
          border: isDark ? "rgba(56, 189, 248, 0.4)" : "#BAE6FD",
          accentColor: "#0284C7",
          actionText: "Resume Trip",
          actionBg: "#0284C7",
        };
      case "closed":
      case "completed":
        return {
          label: "CLOSED",
          color: isDark ? "#34D399" : "#059669",
          bg: isDark ? "rgba(16, 185, 129, 0.2)" : "#DCFCE7",
          border: isDark ? "rgba(52, 211, 153, 0.35)" : "#BBF7D0",
          accentColor: "#10B981",
          actionText: "View Dossier",
          actionBg: isDark ? "rgba(255, 255, 255, 0.08)" : "#F1F5F9",
        };
      case "cancelled":
        return {
          label: "CANCELLED",
          color: isDark ? "#F87171" : "#DC2626",
          bg: isDark ? "rgba(239, 68, 68, 0.2)" : "#FEE2E2",
          border: isDark ? "rgba(248, 113, 113, 0.35)" : "#FECACA",
          accentColor: "#EF4444",
          actionText: "Details",
          actionBg: isDark ? "rgba(255, 255, 255, 0.08)" : "#F1F5F9",
        };
      default:
        return {
          label: String(status || "").toUpperCase(),
          color: theme.textMuted,
          bg: isDark ? "rgba(100, 116, 139, 0.2)" : "#F1F5F9",
          border: theme.border,
          accentColor: theme.textMuted,
          actionText: "Details",
          actionBg: theme.primary,
        };
    }
  };

  // Filter Counts
  const ongoingCount = useMemo(
    () =>
      trips.filter((t) => String(t.status || "").toLowerCase() === "ongoing")
        .length,
    [trips]
  );
  const assignedCount = useMemo(
    () =>
      trips.filter((t) => String(t.status || "").toLowerCase() === "assigned")
        .length,
    [trips]
  );
  const completedCount = useMemo(
    () =>
      trips.filter((t) => {
        const s = String(t.status || "").toLowerCase();
        return s === "completed" || s === "closed";
      }).length,
    [trips]
  );

  // Filtered List
  const filteredTrips = useMemo(() => {
    return trips.filter((trip) => {
      const tripStatusNorm = String(trip.status || "").toLowerCase();
      // 1. Status Filter
      if (selectedFilter !== "all") {
        if (selectedFilter === "completed") {
          if (tripStatusNorm !== "completed" && tripStatusNorm !== "closed") return false;
        } else if (tripStatusNorm !== selectedFilter) {
          return false;
        }
      }
      // 2. Search Query (trip_number, id, pickup, drop, company)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const tripNum = (trip.trip_number || `TRP-${trip.id}`).toLowerCase();
        const pickup = (trip.pickup_location || "").toLowerCase();
        const drop = (trip.drop_location || "").toLowerCase();
        const company = (trip.company_name || "").toLowerCase();
        return (
          tripNum.includes(q) ||
          pickup.includes(q) ||
          drop.includes(q) ||
          company.includes(q)
        );
      }
      return true;
    });
  }, [trips, selectedFilter, searchQuery]);

  const tabs: {
    key: FilterKey;
    label: string;
    count: number;
    icon: (isActive: boolean) => React.ReactNode;
    activeColor: string;
  }[] = [
    {
      key: "all",
      label: "All Trips",
      count: trips.length,
      icon: (isActive) => (
        <LayersFilterIcon
          color={isActive ? "#FFFFFF" : isDark ? "#94A3B8" : "#64748B"}
          size={14}
        />
      ),
      activeColor: theme.primary,
    },
    {
      key: "ongoing",
      label: "Ongoing",
      count: ongoingCount,
      icon: (isActive) => (
        <LiveRadarIcon
          color={isActive ? "#FFFFFF" : isDark ? "#38BDF8" : "#0284C7"}
          size={14}
        />
      ),
      activeColor: "#0284C7",
    },
    {
      key: "assigned",
      label: "Assigned",
      count: assignedCount,
      icon: (isActive) => (
        <ClockPendingIcon
          color={isActive ? "#FFFFFF" : isDark ? "#A5B4FC" : "#6366F1"}
          size={14}
        />
      ),
      activeColor: "#6366F1",
    },
    {
      key: "completed",
      label: "Closed",
      count: completedCount,
      icon: (isActive) => (
        <CheckmarkDoubleIcon
          color={isActive ? "#FFFFFF" : isDark ? "#34D399" : "#10B981"}
          size={14}
        />
      ),
      activeColor: "#059669",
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
            onRefresh={() => fetchData(true)}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {/* Page Title & Status Banner */}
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
              <View style={styles.titleTopBadgeRow}>
                <Text style={[styles.title, { color: theme.textPrimary }]}>
                  My Trips
                </Text>
                {ongoingCount > 0 ? (
                  <View style={styles.liveOngoingHeaderPill}>
                    <View style={styles.livePulseDot} />
                    <Text style={styles.liveOngoingHeaderText}>
                      {ongoingCount} LIVE
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                {isVerifiedActive
                  ? "Assigned dispatches and journey logs"
                  : "Verification status and dispatch eligibility"}
              </Text>
            </View>
          </View>
        </View>

        {/* Verification Lifecycle Gate */}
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
            {/* 1. Sleek Search Input Bar */}
            <View
              style={[
                styles.searchBarContainer,
                {
                  backgroundColor: isDark
                    ? "rgba(30, 41, 59, 0.65)"
                    : "#FFFFFF",
                  borderColor: isDark
                    ? "rgba(255, 255, 255, 0.08)"
                    : theme.border,
                },
              ]}
            >
              <SearchInputIcon color={theme.textMuted} size={16} />
              <TextInput
                style={[styles.searchInput, { color: theme.textPrimary }]}
                placeholder="Search trip ID, city, or company..."
                placeholderTextColor={theme.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
                clearButtonMode="never"
              />
              {searchQuery.trim().length > 0 && (
                <Pressable
                  onPress={() => setSearchQuery("")}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.searchClearBtn}
                >
                  <CloseCircleClearIcon color={theme.textMuted} size={16} />
                </Pressable>
              )}
            </View>

            {/* 2. Interactive Filter Section */}
            <View style={styles.filterSection}>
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
                            ? tab.activeColor
                            : isDark
                            ? "rgba(30, 41, 59, 0.7)"
                            : "#FFFFFF",
                          borderColor: isActive
                            ? tab.activeColor
                            : isDark
                            ? "rgba(255, 255, 255, 0.08)"
                            : theme.border,
                          shadowColor: isActive ? tab.activeColor : "transparent",
                          shadowOpacity: isActive ? 0.35 : 0,
                          shadowRadius: 6,
                          elevation: isActive ? 3 : 1,
                        },
                        pressed && { opacity: 0.88, transform: [{ scale: 0.97 }] },
                      ]}
                    >
                      <View style={styles.filterPillIconRow}>
                        {tab.icon(isActive)}
                        <Text
                          style={[
                            styles.filterPillText,
                            {
                              color: isActive
                                ? "#FFFFFF"
                                : isDark
                                ? "#CBD5E1"
                                : theme.textPrimary,
                              fontWeight: isActive ? "800" : "600",
                            },
                          ]}
                        >
                          {tab.label}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.filterCountBadge,
                          {
                            backgroundColor: isActive
                              ? "rgba(255, 255, 255, 0.28)"
                              : isDark
                              ? "rgba(255, 255, 255, 0.08)"
                              : "#F1F5F9",
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterCountText,
                            {
                              color: isActive
                                ? "#FFFFFF"
                                : isDark
                                ? "#E2E8F0"
                                : theme.textSecondary,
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

              {/* Status & Search Summary Strip */}
              <View style={styles.filterMetaRow}>
                <Text
                  style={[styles.filterMetaText, { color: theme.textSecondary }]}
                >
                  {selectedFilter === "all"
                    ? `Showing all ${filteredTrips.length} dispatches`
                    : `Showing ${filteredTrips.length} ${selectedFilter} dispatch${
                        filteredTrips.length !== 1 ? "es" : ""
                      }`}
                  {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ""}
                </Text>
                {(selectedFilter !== "all" || searchQuery.trim().length > 0) && (
                  <Pressable
                    onPress={() => {
                      setSelectedFilter("all");
                      setSearchQuery("");
                    }}
                    style={styles.resetFiltersBtn}
                  >
                    <Text
                      style={[
                        styles.resetFiltersBtnText,
                        { color: theme.primary },
                      ]}
                    >
                      Reset Filter
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* 3. Filtered Dynamic Trips Cards List */}
            {filteredTrips.length === 0 ? (
              <View
                style={[
                  styles.emptyFilteredBox,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.emptyFilterCircle,
                    {
                      backgroundColor: isDark
                        ? "rgba(79, 70, 229, 0.1)"
                        : "#EEF2FF",
                    },
                  ]}
                >
                  <SearchInputIcon color={theme.primary} size={24} />
                </View>
                <Text
                  style={[
                    styles.emptyFilteredTitle,
                    { color: theme.textPrimary },
                  ]}
                >
                  No Matching Trips Found
                </Text>
                <Text
                  style={[
                    styles.emptyFilteredSubtitle,
                    { color: theme.textSecondary },
                  ]}
                >
                  {searchQuery.trim()
                    ? `No trips match "${searchQuery.trim()}". Try clearing your search keyword.`
                    : `There are currently no trips with status "${selectedFilter}".`}
                </Text>
                <Pressable
                  onPress={() => {
                    setSelectedFilter("all");
                    setSearchQuery("");
                  }}
                  style={[
                    styles.viewAllFilterBtn,
                    { backgroundColor: theme.primary },
                  ]}
                >
                  <Text style={styles.viewAllFilterBtnText}>
                    Show All Trips
                  </Text>
                </Pressable>
              </View>
            ) : (
              filteredTrips.map((trip) => {
                const badge = getStatusBadge(trip.status);
                const isCompleted = String(trip.status || "").toLowerCase() === "completed" || String(trip.status || "").toLowerCase() === "closed";
                const isOngoing = String(trip.status || "").toLowerCase() === "ongoing";
                const isAssigned = String(trip.status || "").toLowerCase() === "assigned";
                const pickupParsed = parseLocationDisplay(trip.pickup_location);
                const dropParsed = parseLocationDisplay(trip.drop_location);
                const tripReference =
                  trip.trip_number || (trip.id ? `#TRP-${trip.id}` : "TRIP");

                const driverPayout =
                  trip.driver_share_amount != null
                    ? Number(trip.driver_share_amount)
                    : null;

                return (
                  <Pressable
                    key={trip.id}
                    onPress={() =>
                      router.push(`/trip/${trip.trip_number || trip.id}`)
                    }
                    style={({ pressed }) => [
                      styles.tripCard,
                      {
                        backgroundColor: theme.surface,
                        borderColor: isOngoing
                          ? isDark
                            ? "rgba(2, 132, 199, 0.5)"
                            : "rgba(2, 132, 199, 0.4)"
                          : isDark
                          ? "rgba(255, 255, 255, 0.08)"
                          : theme.border,
                        borderLeftColor: badge.accentColor,
                        shadowColor: isDark ? "#000000" : "#0F172A",
                      },
                      pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
                    ]}
                  >
                    {/* Top Row: Trip ID Badge + Status Pill */}
                    <View style={styles.cardTopRow}>
                      <View style={styles.tripIdCol}>
                        <View style={styles.tripIdBadgeRow}>
                          <Text
                            style={[
                              styles.tripIdText,
                              { color: theme.primary },
                            ]}
                          >
                            {tripReference}
                          </Text>
                        </View>
                        <View style={styles.dateRow}>
                          <CalendarClockIcon
                            color={theme.textMuted}
                            size={12}
                          />
                          <Text
                            style={[
                              styles.tripDate,
                              { color: theme.textSecondary },
                            ]}
                          >
                            {formatTripDisplayDateTime(trip)}
                          </Text>
                        </View>
                      </View>

                      {/* Status Badge with glowing pill */}
                      <View
                        style={[
                          styles.statusBadge,
                          {
                            backgroundColor: badge.bg,
                            borderColor: badge.border,
                          },
                        ]}
                      >
                        {isOngoing ? (
                          <View style={styles.liveOngoingDot} />
                        ) : isAssigned ? (
                          <ClockPendingIcon color={badge.color} size={11} />
                        ) : (
                          <CheckmarkDoubleIcon color={badge.color} size={11} />
                        )}
                        <Text
                          style={[styles.statusText, { color: badge.color }]}
                        >
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    {/* Meta Row: Company and Vehicle Type */}
                    <View style={styles.metaTagsRow}>
                      {trip.company_name ? (
                        <View
                          style={[
                            styles.companyPill,
                            {
                              backgroundColor: isDark
                                ? "rgba(255, 255, 255, 0.04)"
                                : "#F8FAFC",
                              borderColor: isDark
                                ? "rgba(255, 255, 255, 0.06)"
                                : "#E2E8F0",
                            },
                          ]}
                        >
                          <BuildingIcon color={theme.textMuted} size={12} />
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
                      ) : null}

                      {trip.vehicle_type ? (
                        <View
                          style={[
                            styles.vehiclePill,
                            {
                              backgroundColor: isDark
                                ? "rgba(255, 255, 255, 0.04)"
                                : "#F8FAFC",
                              borderColor: isDark
                                ? "rgba(255, 255, 255, 0.06)"
                                : "#E2E8F0",
                            },
                          ]}
                        >
                          <CarFrontIcon color={theme.textMuted} size={12} />
                          <Text
                            style={[
                              styles.vehicleName,
                              { color: theme.textSecondary },
                            ]}
                          >
                            {trip.vehicle_type}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Route Timeline Container */}
                    <View
                      style={[
                        styles.routeCardBox,
                        {
                          backgroundColor: isDark
                            ? "rgba(15, 23, 42, 0.55)"
                            : "#F8FAFC",
                          borderColor: isDark
                            ? "rgba(255, 255, 255, 0.04)"
                            : "#EDF2F7",
                        },
                      ]}
                    >
                      {/* Pickup Waypoint */}
                      <View style={styles.waypointRow}>
                        <View style={styles.waypointIconCol}>
                          <View
                            style={[
                              styles.waypointPinCircle,
                              {
                                backgroundColor: isDark
                                  ? "rgba(59, 130, 246, 0.18)"
                                  : "#EFF6FF",
                              },
                            ]}
                          >
                            <MapPinPickupIcon color="#3B82F6" size={13} />
                          </View>
                          <View
                            style={[
                              styles.waypointConnectorLine,
                              {
                                backgroundColor: isDark
                                  ? "rgba(100, 116, 139, 0.35)"
                                  : "#CBD5E1",
                              },
                            ]}
                          />
                        </View>
                        <View style={styles.waypointTextCol}>
                          <Text style={styles.waypointMicroLabel}>
                            PICKUP
                          </Text>
                          <Text
                            style={[
                              styles.waypointMainCity,
                              { color: theme.textPrimary },
                            ]}
                            numberOfLines={1}
                          >
                            {pickupParsed.main}
                          </Text>
                          {pickupParsed.sub ? (
                            <Text
                              style={[
                                styles.waypointSubAddress,
                                { color: theme.textSecondary },
                              ]}
                              numberOfLines={1}
                            >
                              {pickupParsed.sub}
                            </Text>
                          ) : null}
                        </View>
                      </View>

                      {/* Dropoff Waypoint */}
                      <View style={styles.waypointRow}>
                        <View style={styles.waypointIconCol}>
                          <View
                            style={[
                              styles.waypointPinCircle,
                              {
                                backgroundColor: isDark
                                  ? "rgba(16, 185, 129, 0.18)"
                                  : "#ECFDF5",
                              },
                            ]}
                          >
                            <FlagDestinationIcon color="#10B981" size={13} />
                          </View>
                        </View>
                        <View style={styles.waypointTextCol}>
                          <Text
                            style={[
                              styles.waypointMicroLabel,
                              { color: "#10B981" },
                            ]}
                          >
                            DROPOFF
                          </Text>
                          <Text
                            style={[
                              styles.waypointMainCity,
                              { color: theme.textPrimary },
                            ]}
                            numberOfLines={1}
                          >
                            {dropParsed.main}
                          </Text>
                          {dropParsed.sub ? (
                            <Text
                              style={[
                                styles.waypointSubAddress,
                                { color: theme.textSecondary },
                              ]}
                              numberOfLines={1}
                            >
                              {dropParsed.sub}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </View>

                    {/* Card Footer: Driver Payout & High-Impact Action Button */}
                    <View style={styles.cardFooterRow}>
                      <View style={styles.footerFareLeft}>
                        <View
                          style={[
                            styles.payoutIconCircle,
                            {
                              backgroundColor: isCompleted
                                ? (isDark ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5")
                                : (isDark ? "rgba(2, 132, 199, 0.15)" : "#EFF6FF"),
                            },
                          ]}
                        >
                          <WalletPayoutIcon color={isCompleted ? "#10B981" : theme.primary} size={18} />
                        </View>
                        <View>
                          <Text
                            style={[
                              styles.fareMicroLabel,
                              { color: theme.textSecondary },
                            ]}
                          >
                            Trip Payout
                          </Text>
                          {isCompleted && driverPayout != null ? (
                            <Text
                              style={[
                                styles.fareAmountValue,
                                { color: isDark ? "#34D399" : "#059669" },
                              ]}
                            >
                              ₹{Number(driverPayout).toLocaleString("en-IN")}
                            </Text>
                          ) : (
                            <Text
                              style={[
                                styles.fareAmountValue,
                                { fontSize: 12, color: theme.textSecondary, fontWeight: "600" },
                              ]}
                            >
                              Credited after completion
                            </Text>
                          )}
                        </View>
                      </View>

                      {/* Contextual Action Button */}
                      <View
                        style={[
                          styles.actionCtaBtn,
                          {
                            backgroundColor:
                              isAssigned || isOngoing
                                ? badge.actionBg
                                : isDark
                                ? "rgba(255, 255, 255, 0.08)"
                                : "#EEF2FF",
                            shadowColor:
                              isAssigned || isOngoing
                                ? badge.actionBg
                                : "transparent",
                            shadowOpacity: isAssigned || isOngoing ? 0.35 : 0,
                            shadowRadius: 5,
                            elevation: isAssigned || isOngoing ? 2 : 0,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.actionCtaBtnText,
                            {
                              color:
                                isAssigned || isOngoing
                                  ? "#FFFFFF"
                                  : theme.primary,
                              fontWeight: "700",
                            },
                          ]}
                        >
                          {badge.actionText}
                        </Text>
                        {isAssigned || isOngoing ? (
                          <ArrowRightSlimIcon color="#FFFFFF" size={13} />
                        ) : (
                          <ChevronRightIcon color={theme.primary} size={14} />
                        )}
                      </View>
                    </View>
                  </Pressable>
                );
              })
            )}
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
    paddingBottom: 48,
  },

  /* Title Row */
  headerRow: {
    marginBottom: 14,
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
  titleTopBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  liveOngoingHeaderPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(2, 132, 199, 0.15)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(2, 132, 199, 0.35)",
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#0284C7",
  },
  liveOngoingHeaderText: {
    color: "#0284C7",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "500",
    marginTop: 2,
  },

  /* Search Input */
  searchBarContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: "500",
    paddingVertical: 0,
  },
  searchClearBtn: {
    padding: 2,
  },

  /* Filter Section */
  filterSection: {
    marginBottom: 14,
  },
  filterScroll: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 22,
    borderWidth: 1,
  },
  filterPillIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  filterPillText: {
    fontSize: 13,
    letterSpacing: -0.1,
  },
  filterCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 12,
    minWidth: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  filterCountText: {
    fontSize: 11,
    fontWeight: "800",
  },
  filterMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    paddingHorizontal: 2,
  },
  filterMetaText: {
    fontSize: 12,
    fontWeight: "500",
  },
  resetFiltersBtn: {
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  resetFiltersBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },

  /* Trip Card */
  tripCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.2,
    borderLeftWidth: 4.5,
    marginBottom: 14,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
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
  tripIdBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tripIdText: {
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
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 9,
    borderWidth: 1,
  },
  liveOngoingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#0284C7",
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.4,
  },

  metaTagsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    flexWrap: "wrap",
  },
  companyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 7,
    borderWidth: 1,
  },
  companyName: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  vehiclePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 7,
    borderWidth: 1,
  },
  vehicleName: {
    fontSize: 11.5,
    fontWeight: "600",
    textTransform: "capitalize",
  },

  /* Waypoints Box */
  routeCardBox: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  waypointRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  waypointIconCol: {
    alignItems: "center",
    width: 22,
  },
  waypointPinCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  waypointConnectorLine: {
    width: 2,
    height: 18,
    marginVertical: 2,
    borderRadius: 1,
  },
  waypointTextCol: {
    flex: 1,
    paddingBottom: 2,
  },
  waypointMicroLabel: {
    fontSize: 8.5,
    fontWeight: "800",
    letterSpacing: 0.6,
    color: "#3B82F6",
    marginBottom: 1,
  },
  waypointMainCity: {
    fontSize: 13.5,
    fontWeight: "700",
    letterSpacing: -0.1,
  },
  waypointSubAddress: {
    fontSize: 11.5,
    fontWeight: "500",
    marginTop: 1,
  },

  /* Card Footer Row */
  cardFooterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 4,
  },
  footerFareLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  payoutIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  fareMicroLabel: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  fareAmountValue: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.2,
  },

  actionCtaBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8.5,
    borderRadius: 11,
  },
  actionCtaBtnText: {
    fontSize: 12.5,
    letterSpacing: -0.1,
  },

  /* Empty States & Errors */
  emptyContainer: {
    borderRadius: 20,
    padding: 32,
    borderWidth: 1,
    alignItems: "center",
    marginVertical: 18,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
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

  emptyFilteredBox: {
    borderRadius: 18,
    padding: 28,
    borderWidth: 1,
    alignItems: "center",
    marginVertical: 14,
  },
  emptyFilterCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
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
    marginBottom: 16,
  },
  viewAllFilterBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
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
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    alignItems: "center",
    marginVertical: 16,
  },
  errorCardText: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 14,
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
});