import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { useAuthStore } from "../../store/auth.store";
import { AppHeader } from "../../components/common/AppHeader";
import { getDriverProfile } from "../../services/profile.service";
import type { DriverProfile, DriverLicenseType } from "../../types/profile";
import {
  UserIcon,
  PhoneIcon,
  MailIcon,
  CheckIcon,
} from "../../components/forms/AuthIcons";
import {
  CalendarIcon,
  IdCardIcon,
  RefreshIcon,
  AlertCircleIcon,
} from "../../components/profile/ProfileIcons";

export default function ProfileScreen() {
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const { user, logout, updateUser } = useAuthStore();

  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fetchProfile = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setErrorMessage(null);

    try {
      const response = await getDriverProfile();
      if (response && response.data) {
        setProfile(response.data);
        // Sync user name and KYC status with auth store
        if (response.data.name && response.data.name !== user?.name) {
          updateUser({ name: response.data.name });
        }
        if (response.data.kyc_status && response.data.kyc_status !== user?.kyc_status) {
          updateUser({ kyc_status: response.data.kyc_status });
        }
      } else {
        setErrorMessage("Unable to retrieve profile data.");
      }
    } catch (err: any) {
      const status = err?.response?.status || err?.response?.data?.statusCode;
      const apiMsg =
        err?.response?.data?.message ||
        err?.response?.data?.error?.message ||
        "Could not load driver profile. Please check network connection.";
      const msgStr = typeof apiMsg === "string" ? apiMsg : "Failed to load profile.";
      const isAuthError =
        status === 401 ||
        msgStr.toLowerCase().includes("unauthorized") ||
        msgStr.toLowerCase().includes("token");

      if (isAuthError) {
        handleLogout();
        return;
      }
      setErrorMessage(msgStr);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user?.name, updateUser]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleLogout = async () => {
    try {
      await logout();
      router.replace("/login");
    } catch (err) {
      console.warn("Logout failed", err);
    }
  };

  const formatDate = (dateStr?: string | null): string => {
    if (!dateStr) return "Not provided";
    try {
      const clean = dateStr.substring(0, 10);
      const date = new Date(clean);
      if (isNaN(date.getTime())) return clean;
      return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  const getLicenseTypeLabel = (type: DriverLicenseType): { label: string; emoji: string } => {
    switch (type) {
      case "car":
        return { label: "Car (LMV)", emoji: "🚗" };
      case "bike":
        return { label: "Bike (MCWG)", emoji: "🏍️" };
      case "heavy_vehicle":
        return { label: "Heavy Vehicle (HMV)", emoji: "🚛" };
      case "three_wheeler":
        return { label: "Three Wheeler (3W)", emoji: "🛺" };
      default:
        return { label: type, emoji: "🚙" };
    }
  };


  // Fallback values when profile is loading or partially available
  const displayName = profile?.name || user?.name || "Driver Partner";
  const displayPhone = profile?.phone || user?.phone || "Not provided";
  const displayEmail = profile?.email || user?.email || "Not provided";
  const displayStatus = (profile?.driver_status || profile?.user_status || user?.status || "active").toUpperCase();
  const avatarLetter = displayName ? displayName.charAt(0).toUpperCase() : "D";

  const isSessionExpired = errorMessage?.toLowerCase().includes("session") || errorMessage?.toLowerCase().includes("unauthorized");

  return (
    <View
      style={[
        styles.safeArea,
        { backgroundColor: theme.surface },
      ]}
    >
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
            onRefresh={() => fetchProfile(true)}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {/* Success Banner */}
        {successMessage ? (
          <View
            style={[
              styles.bannerBox,
              {
                backgroundColor: isDark
                  ? "rgba(5, 150, 105, 0.15)"
                  : theme.tertiaryContainer,
                borderColor: theme.tertiary,
              },
            ]}
          >
            <CheckIcon color={theme.tertiary} size={18} />
            <Text style={[styles.bannerText, { color: theme.tertiary }]}>
              {successMessage}
            </Text>
          </View>
        ) : null}

        {/* Error Banner when profile is already visible */}
        {errorMessage && profile ? (
          <View
            style={[
              styles.bannerBox,
              {
                backgroundColor: isDark
                  ? "rgba(255, 180, 171, 0.12)"
                  : theme.errorLight,
                borderColor: theme.error,
              },
            ]}
          >
            <AlertCircleIcon color={theme.error} size={18} />
            <Text style={[styles.bannerText, { color: theme.error }]}>
              {errorMessage}
            </Text>
            {isSessionExpired ? (
              <Pressable onPress={handleLogout} hitSlop={8} style={{ paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text style={{ color: theme.error, fontWeight: "700", fontSize: 12 }}>Sign In</Text>
              </Pressable>
            ) : (
              <Pressable onPress={() => fetchProfile(true)} hitSlop={8}>
                <RefreshIcon color={theme.error} size={16} />
              </Pressable>
            )}
          </View>
        ) : null}

        {/* Loading State Skeleton */}
        {isLoading && !profile ? (
          <View
            style={[
              styles.card,
              styles.loadingCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
              Loading driver profile...
            </Text>
          </View>
        ) : errorMessage && !profile ? (
          /* Full Error State Card */
          <View
            style={[
              styles.card,
              styles.errorCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <AlertCircleIcon color={theme.error} size={36} />
            <Text style={[styles.errorTitle, { color: theme.textPrimary }]}>
              {isSessionExpired ? "Session Expired" : "Unable to Load Profile"}
            </Text>
            <Text style={[styles.errorSubtitle, { color: theme.textSecondary }]}>
              {errorMessage}
            </Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              {isSessionExpired ? (
                <Pressable
                  onPress={handleLogout}
                  style={[styles.retryBtn, { backgroundColor: theme.primary, minWidth: 150 }]}
                >
                  <Text style={[styles.retryBtnText, { color: theme.onPrimary }]}>
                    Sign In Again
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => fetchProfile()}
                  style={[styles.retryBtn, { backgroundColor: theme.primary }]}
                >
                  <RefreshIcon color={theme.onPrimary} size={16} />
                  <Text style={[styles.retryBtnText, { color: theme.onPrimary }]}>
                    Retry Loading
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : (
          /* Profile Content */
          <>
            {/* ── HERO CARD ── */}
            <View
              style={[
                styles.card,
                styles.profileHeroCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              {/* Top row: avatar + name/status side by side */}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                {/* Avatar */}
                <View
                  style={[
                    styles.avatarCircle,
                    { backgroundColor: theme.primary },
                  ]}
                >
                  <Text style={[styles.avatarInitial, { color: theme.onPrimary }]}>
                    {avatarLetter}
                  </Text>
                </View>

                {/* Name + phone + status */}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.profileName, { color: theme.textPrimary }]}>
                    {displayName}
                  </Text>
                  <Text style={[styles.profilePhone, { color: theme.textSecondary }]}>
                    {displayPhone}
                  </Text>
                  <View style={[styles.badgeRow, { marginTop: 6 }]}>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor:
                            displayStatus === "ACTIVE"
                              ? isDark ? "rgba(5,150,105,0.2)" : theme.tertiaryContainer
                              : displayStatus === "REJECTED"
                              ? isDark ? "rgba(239,68,68,0.2)" : "#FEE2E2"
                              : displayStatus === "UNDER_REVIEW"
                              ? isDark ? "rgba(251,191,36,0.2)" : theme.warningContainer
                              : isDark ? "rgba(79,70,229,0.2)" : "#EEF2FF",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          {
                            color:
                              displayStatus === "ACTIVE" ? theme.tertiary
                              : displayStatus === "REJECTED" ? theme.danger
                              : displayStatus === "UNDER_REVIEW" ? theme.warning
                              : theme.primary,
                          },
                        ]}
                      >
                        {displayStatus === "ACTIVE" ? "✓ ACTIVE DRIVER"
                          : displayStatus === "REJECTED" ? "⚠️ REJECTED"
                          : displayStatus === "UNDER_REVIEW" ? "⏳ UNDER REVIEW"
                          : "📝 ONBOARDING"}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* Stat strip: Driver ID · Rating · Status */}
              <View
                style={{
                  flexDirection: "row",
                  marginTop: 16,
                  borderRadius: 14,
                  overflow: "hidden",
                  borderWidth: 1,
                  borderColor: theme.border,
                }}
              >
                {[
                  { label: "Driver ID", value: profile?.driver_id ? `#${profile.driver_id}` : "—" },
                  { label: "Rating", value: "⭐ 4.92" },
                  { label: "Status", value: displayStatus === "ACTIVE" ? "Active" : displayStatus === "UNDER_REVIEW" ? "Review" : displayStatus === "REJECTED" ? "Rejected" : "Onboarding" },
                ].map((stat, i, arr) => (
                  <View
                    key={stat.label}
                    style={{
                      flex: 1,
                      alignItems: "center",
                      paddingVertical: 10,
                      borderRightWidth: i < arr.length - 1 ? 1 : 0,
                      borderRightColor: theme.border,
                      backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)",
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "800", color: theme.textPrimary }}>
                      {stat.value}
                    </Text>
                    <Text style={{ fontSize: 10, color: theme.textMuted, marginTop: 2, fontWeight: "500" }}>
                      {stat.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* ── KYC STATUS CARD ── */}
            <Pressable
              onPress={() => router.push("/kyc")}
              style={[
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderColor:
                    displayStatus === "ACTIVE" ? theme.tertiary
                    : displayStatus === "UNDER_REVIEW" ? theme.warning
                    : displayStatus === "REJECTED" ? theme.error
                    : theme.primary,
                  padding: 14,
                },
              ]}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                {/* Left: icon circle */}
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor:
                      displayStatus === "ACTIVE"
                        ? isDark ? "rgba(16,185,129,0.15)" : "#ECFDF5"
                        : displayStatus === "UNDER_REVIEW"
                        ? isDark ? "rgba(245,158,11,0.15)" : "#FEF3C7"
                        : displayStatus === "REJECTED"
                        ? isDark ? "rgba(239,68,68,0.15)" : "#FEE2E2"
                        : isDark ? "rgba(79,70,229,0.15)" : "#EEF2FF",
                  }}
                >
                  <Text style={{ fontSize: 20 }}>
                    {displayStatus === "ACTIVE" ? "✅" : displayStatus === "UNDER_REVIEW" ? "⏳" : displayStatus === "REJECTED" ? "⚠️" : "📋"}
                  </Text>
                </View>

                {/* Middle: text */}
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: theme.textPrimary }}>
                    5-Step KYC Verification
                  </Text>
                  <Text style={{ fontSize: 11, color: theme.textSecondary, marginTop: 2, lineHeight: 15 }}>
                    {displayStatus === "ACTIVE"
                      ? "Identity, DL, PAN, PCC & Nominee verified"
                      : displayStatus === "UNDER_REVIEW"
                      ? "Documents submitted · Under dispatch review"
                      : displayStatus === "REJECTED"
                      ? "Action needed — tap to fix & resubmit"
                      : "Complete all 5 steps to unlock active trips"}
                  </Text>
                </View>

                {/* Right: badge + arrow */}
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <View
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 3,
                      borderRadius: 8,
                      backgroundColor:
                        displayStatus === "ACTIVE" ? isDark ? "rgba(16,185,129,0.2)" : "#DCFCE7"
                        : displayStatus === "UNDER_REVIEW" ? isDark ? "rgba(245,158,11,0.2)" : "#FEF3C7"
                        : displayStatus === "REJECTED" ? isDark ? "rgba(239,68,68,0.2)" : "#FEE2E2"
                        : isDark ? "rgba(79,70,229,0.2)" : "#EEF2FF",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: "800",
                        color:
                          displayStatus === "ACTIVE" ? theme.tertiary
                          : displayStatus === "UNDER_REVIEW" ? theme.warning
                          : displayStatus === "REJECTED" ? theme.danger
                          : theme.primary,
                      }}
                    >
                      {displayStatus === "ACTIVE" ? "VERIFIED" : displayStatus === "UNDER_REVIEW" ? "REVIEW" : displayStatus === "REJECTED" ? "REJECTED" : "PENDING"}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 16, color: theme.textMuted }}>›</Text>
                </View>
              </View>
            </Pressable>

            {/* ── FULL DETAIL SECTIONS ── */}
            {/* Personal Information */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Personal Information</Text>
              <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>Your contact and identity details</Text>
            </View>
            <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <UserIcon color={theme.textMuted} size={16} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Full Name</Text>
                </View>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>{displayName}</Text>
              </View>
              <View style={[styles.divider, { backgroundColor: theme.border }]} />
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <PhoneIcon color={theme.textMuted} size={16} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Phone</Text>
                </View>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>{displayPhone}</Text>
              </View>
              <View style={[styles.divider, { backgroundColor: theme.border }]} />
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <MailIcon color={theme.textMuted} size={16} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Email</Text>
                </View>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]} numberOfLines={1}>{displayEmail}</Text>
              </View>
              <View style={[styles.divider, { backgroundColor: theme.border }]} />
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <CalendarIcon color={theme.textMuted} size={16} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Date of Birth</Text>
                </View>
                <Text style={[styles.infoValue, { color: profile?.date_of_birth ? theme.textPrimary : theme.textMuted, fontStyle: profile?.date_of_birth ? "normal" : "italic" }]}>
                  {formatDate(profile?.date_of_birth)}
                </Text>
              </View>
            </View>

            {/* Driver & License Information */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Driver & License Information</Text>
              <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>Authorized driving credentials on HireD</Text>
            </View>
            <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <IdCardIcon color={theme.textMuted} size={16} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>License No.</Text>
                </View>
                <Text style={[styles.infoValue, { color: profile?.license_number ? theme.textPrimary : theme.textMuted, fontStyle: profile?.license_number ? "normal" : "italic" }]}>
                  {profile?.license_number || "Not provided"}
                </Text>
              </View>
              <View style={[styles.divider, { backgroundColor: theme.border }]} />
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <CalendarIcon color={theme.textMuted} size={16} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>Expiry</Text>
                </View>
                <Text style={[styles.infoValue, { color: profile?.license_expiry ? theme.textPrimary : theme.textMuted, fontStyle: profile?.license_expiry ? "normal" : "italic" }]}>
                  {formatDate(profile?.license_expiry)}
                </Text>
              </View>
              <View style={[styles.divider, { backgroundColor: theme.border }]} />
              <View style={styles.categoryBlock}>
                <Text style={[styles.categoryHeading, { color: theme.textSecondary }]}>Licensed Vehicle Types</Text>
                <View style={styles.pillsRow}>
                  {profile?.license_types && profile.license_types.length > 0 ? (
                    profile.license_types.map((type) => {
                      const meta = getLicenseTypeLabel(type);
                      return (
                        <View key={type} style={[styles.typePill, { backgroundColor: isDark ? "rgba(80,85,247,0.15)" : theme.primaryContainer, borderColor: theme.primary }]}>
                          <Text style={styles.typePillEmoji}>{meta.emoji}</Text>
                          <Text style={[styles.typePillText, { color: theme.primary }]}>{meta.label}</Text>
                        </View>
                      );
                    })
                  ) : (
                    <Text style={[styles.emptyText, { color: theme.textMuted }]}>No vehicle categories specified</Text>
                  )}
                </View>
              </View>
            </View>
          </>
        )}

        {/* 4. Logout Button */}
        <Pressable
          onPress={handleLogout}
          style={[
            styles.logoutBtn,
            {
              borderColor: theme.error,
              backgroundColor: isDark
                ? "rgba(255, 180, 171, 0.08)"
                : theme.errorLight,
            },
          ]}
        >
          <Text style={[styles.logoutBtnText, { color: theme.error }]}>
            Sign Out of Account
          </Text>
        </Pressable>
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
    paddingBottom: 40,
  },
  bannerBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  card: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  loadingCard: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: "600",
  },
  errorCard: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 36,
    paddingHorizontal: 20,
    gap: 10,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  errorSubtitle: {
    fontSize: 13,
    textAlign: "center",
    marginBottom: 8,
  },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  profileHeroCard: {
    padding: 16,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  avatarWrapper: {
    position: "relative",
  },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#5055F7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarInitial: {
    fontSize: 28,
    fontWeight: "800",
  },
  heroDetails: {
    gap: 3,
  },
  profileName: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  profilePhone: {
    fontSize: 13,
    fontWeight: "500",
    marginBottom: 8,
  },
  badgeRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
    alignItems: "center",
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  idBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  idBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  ratingBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: "800",
  },
  sectionHeader: {
    marginTop: 4,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  infoLabelGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: "500",
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "700",
    maxWidth: "55%",
    textAlign: "right",
  },
  divider: {
    height: 1,
    marginVertical: 6,
  },
  categoryBlock: {
    paddingTop: 8,
  },
  categoryHeading: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  pillsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  typePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  typePillEmoji: {
    fontSize: 13,
  },
  typePillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  emptyText: {
    fontSize: 13,
    fontStyle: "italic",
  },
  logoutBtn: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    marginBottom: 24,
  },
  logoutBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
});