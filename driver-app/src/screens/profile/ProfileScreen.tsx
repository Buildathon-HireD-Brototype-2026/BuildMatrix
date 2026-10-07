import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useTheme, type ThemeMode } from "../../hooks/useTheme";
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
  EditPencilIcon,
  RefreshIcon,
  AlertCircleIcon,
} from "../../components/profile/ProfileIcons";
import { EditProfileModal } from "../../components/profile/EditProfileModal";

export default function ProfileScreen() {
  const router = useRouter();
  const { theme, isDark, mode, setThemeMode } = useTheme();
  const { user, logout, updateUser } = useAuthStore();

  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);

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
        // Sync user name and status with auth store
        if (response.data.name && response.data.name !== user?.name) {
          updateUser({ name: response.data.name });
        }
      } else {
        setErrorMessage("Unable to retrieve profile data.");
      }
    } catch (err: any) {
      const apiMsg =
        err?.response?.data?.message ||
        err?.response?.data?.error?.message ||
        "Could not load driver profile. Please check network connection.";
      setErrorMessage(typeof apiMsg === "string" ? apiMsg : "Failed to load profile.");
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

  const handleProfileUpdated = (updated: DriverProfile) => {
    setProfile(updated);
    if (updated.name) {
      updateUser({ name: updated.name });
    }
    setSuccessMessage("Driver profile updated successfully!");
    setTimeout(() => {
      setSuccessMessage(null);
    }, 4000);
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

  const themeOptions: Array<{
    mode: ThemeMode;
    title: string;
    description: string;
    icon: string;
  }> = [
    {
      mode: "system",
      title: "System Default",
      description: "Automatically matches your phone's dark or light display mode.",
      icon: "📱",
    },
    {
      mode: "light",
      title: "Light Mode",
      description: "High-contrast bright interface optimized for daytime driving.",
      icon: "☀️",
    },
    {
      mode: "dark",
      title: "Dark Mode",
      description: "Glare-reducing OLED dark slate palette designed for night shifts.",
      icon: "🌙",
    },
  ];

  // Fallback values when profile is loading or partially available
  const displayName = profile?.name || user?.name || "Driver Partner";
  const displayPhone = profile?.phone || user?.phone || "Not provided";
  const displayEmail = profile?.email || user?.email || "Not provided";
  const displayStatus = (profile?.driver_status || profile?.user_status || user?.status || "active").toUpperCase();
  const avatarLetter = displayName ? displayName.charAt(0).toUpperCase() : "D";

  return (
    <SafeAreaView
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
            <Pressable onPress={() => fetchProfile(true)} hitSlop={8}>
              <RefreshIcon color={theme.error} size={16} />
            </Pressable>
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
              Unable to Load Profile
            </Text>
            <Text style={[styles.errorSubtitle, { color: theme.textSecondary }]}>
              {errorMessage}
            </Text>
            <Pressable
              onPress={() => fetchProfile()}
              style={[styles.retryBtn, { backgroundColor: theme.primary }]}
            >
              <RefreshIcon color={theme.onPrimary} size={16} />
              <Text style={[styles.retryBtnText, { color: theme.onPrimary }]}>
                Retry Loading
              </Text>
            </Pressable>
          </View>
        ) : (
          /* Profile Content */
          <>
            {/* 1. Profile Hero Card */}
            <View
              style={[
                styles.card,
                styles.profileHeroCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={styles.heroTopRow}>
                {/* Avatar with dynamic initial */}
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

                {/* Edit Button */}
                <Pressable
                  onPress={() => setIsEditModalOpen(true)}
                  style={({ pressed }) => [
                    styles.editProfileBtn,
                    {
                      borderColor: theme.primary,
                      backgroundColor: pressed
                        ? isDark
                          ? "rgba(80, 85, 247, 0.2)"
                          : theme.primaryContainer
                        : isDark
                        ? theme.surfaceElevated
                        : theme.surfaceContainer,
                    },
                  ]}
                >
                  <EditPencilIcon color={theme.primary} size={14} />
                  <Text style={[styles.editProfileBtnText, { color: theme.primary }]}>
                    Edit Profile
                  </Text>
                </Pressable>
              </View>

              {/* Name & Phone */}
              <View style={styles.heroDetails}>
                <Text style={[styles.profileName, { color: theme.textPrimary }]}>
                  {displayName}
                </Text>
                <Text style={[styles.profilePhone, { color: theme.textSecondary }]}>
                  {displayPhone}
                </Text>

                {/* Badge Row */}
                <View style={styles.badgeRow}>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          displayStatus === "ACTIVE"
                            ? isDark
                              ? "rgba(5, 150, 105, 0.2)"
                              : theme.tertiaryContainer
                            : isDark
                            ? "rgba(251, 191, 36, 0.2)"
                            : theme.warningContainer,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        {
                          color:
                            displayStatus === "ACTIVE"
                              ? theme.tertiary
                              : theme.warning,
                        },
                      ]}
                    >
                      ✓ {displayStatus} DRIVER
                    </Text>
                  </View>

                  {profile?.driver_id ? (
                    <View
                      style={[
                        styles.idBadge,
                        {
                          backgroundColor: isDark
                            ? theme.surfaceElevated
                            : theme.surfaceContainer,
                          borderColor: theme.border,
                        },
                      ]}
                    >
                      <Text style={[styles.idBadgeText, { color: theme.textSecondary }]}>
                        ID #{profile.driver_id}
                      </Text>
                    </View>
                  ) : null}

                  <View
                    style={[
                      styles.ratingBadge,
                      {
                        backgroundColor: isDark
                          ? "rgba(251, 191, 36, 0.15)"
                          : theme.warningContainer,
                      },
                    ]}
                  >
                    <Text style={[styles.ratingText, { color: theme.warning }]}>
                      ⭐ 4.92 Rating
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* 2. Personal Information Section */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Personal Information
              </Text>
              <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                Your contact and identity details
              </Text>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              {/* Full Name */}
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <UserIcon color={theme.textMuted} size={18} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
                    Full Name
                  </Text>
                </View>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                  {displayName}
                </Text>
              </View>

              <View style={[styles.divider, { backgroundColor: theme.border }]} />

              {/* Phone */}
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <PhoneIcon color={theme.textMuted} size={18} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
                    Phone Number
                  </Text>
                </View>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                  {displayPhone}
                </Text>
              </View>

              <View style={[styles.divider, { backgroundColor: theme.border }]} />

              {/* Email */}
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <MailIcon color={theme.textMuted} size={18} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
                    Email Address
                  </Text>
                </View>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                  {displayEmail}
                </Text>
              </View>

              <View style={[styles.divider, { backgroundColor: theme.border }]} />

              {/* Date of Birth */}
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <CalendarIcon color={theme.textMuted} size={18} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
                    Date of Birth
                  </Text>
                </View>
                <Text
                  style={[
                    styles.infoValue,
                    {
                      color: profile?.date_of_birth
                        ? theme.textPrimary
                        : theme.textMuted,
                      fontStyle: profile?.date_of_birth ? "normal" : "italic",
                    },
                  ]}
                >
                  {formatDate(profile?.date_of_birth)}
                </Text>
              </View>
            </View>

            {/* 3. Driver & License Information */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Driver & License Information
              </Text>
              <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                Authorized driving credentials on HireD
              </Text>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              {/* License Number */}
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <IdCardIcon color={theme.textMuted} size={18} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
                    License Number
                  </Text>
                </View>
                <Text
                  style={[
                    styles.infoValue,
                    {
                      color: profile?.license_number
                        ? theme.textPrimary
                        : theme.textMuted,
                      fontStyle: profile?.license_number ? "normal" : "italic",
                    },
                  ]}
                >
                  {profile?.license_number || "Not provided"}
                </Text>
              </View>

              <View style={[styles.divider, { backgroundColor: theme.border }]} />

              {/* License Expiry */}
              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <CalendarIcon color={theme.textMuted} size={18} />
                  <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
                    License Expiry
                  </Text>
                </View>
                <Text
                  style={[
                    styles.infoValue,
                    {
                      color: profile?.license_expiry
                        ? theme.textPrimary
                        : theme.textMuted,
                      fontStyle: profile?.license_expiry ? "normal" : "italic",
                    },
                  ]}
                >
                  {formatDate(profile?.license_expiry)}
                </Text>
              </View>

              <View style={[styles.divider, { backgroundColor: theme.border }]} />

              {/* License Types Categories */}
              <View style={styles.categoryBlock}>
                <Text style={[styles.categoryHeading, { color: theme.textSecondary }]}>
                  Licensed Vehicle Types
                </Text>
                <View style={styles.pillsRow}>
                  {profile?.license_types && profile.license_types.length > 0 ? (
                    profile.license_types.map((type) => {
                      const meta = getLicenseTypeLabel(type);
                      return (
                        <View
                          key={type}
                          style={[
                            styles.typePill,
                            {
                              backgroundColor: isDark
                                ? "rgba(80, 85, 247, 0.15)"
                                : theme.primaryContainer,
                              borderColor: theme.primary,
                            },
                          ]}
                        >
                          <Text style={styles.typePillEmoji}>{meta.emoji}</Text>
                          <Text
                            style={[
                              styles.typePillText,
                              { color: theme.primary },
                            ]}
                          >
                            {meta.label}
                          </Text>
                        </View>
                      );
                    })
                  ) : (
                    <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                      No vehicle categories specified
                    </Text>
                  )}
                </View>
              </View>
            </View>
          </>
        )}

        {/* 4. Appearance & Theme Section (Always accessible) */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Appearance & Display
          </Text>
          <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
            Adapts to your driving conditions
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          {themeOptions.map((opt, index) => {
            const isSelected = mode === opt.mode;
            const isLast = index === themeOptions.length - 1;

            return (
              <Pressable
                key={opt.mode}
                onPress={() => setThemeMode(opt.mode)}
                style={({ pressed }) => [
                  styles.themeOptionRow,
                  !isLast && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.border,
                  },
                  pressed && {
                    backgroundColor: isDark
                      ? "rgba(255, 255, 255, 0.04)"
                      : "rgba(0, 0, 0, 0.02)",
                  },
                ]}
              >
                <View
                  style={[
                    styles.themeIconBox,
                    {
                      backgroundColor: isSelected
                        ? theme.primaryContainer
                        : isDark
                        ? theme.surfaceElevated
                        : theme.surfaceContainer,
                    },
                  ]}
                >
                  <Text style={styles.themeOptionEmoji}>{opt.icon}</Text>
                </View>

                <View style={styles.themeTextContainer}>
                  <View style={styles.themeTitleRow}>
                    <Text
                      style={[
                        styles.themeOptionTitle,
                        {
                          color: isSelected ? theme.primary : theme.textPrimary,
                          fontWeight: isSelected ? "700" : "600",
                        },
                      ]}
                    >
                      {opt.title}
                    </Text>
                    {isSelected && (
                      <View
                        style={[
                          styles.activeCheckPill,
                          { backgroundColor: theme.primary },
                        ]}
                      >
                        <Text style={[styles.activeCheckText, { color: theme.onPrimary }]}>
                          ACTIVE
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text
                    style={[
                      styles.themeOptionDescription,
                      { color: theme.textSecondary },
                    ]}
                  >
                    {opt.description}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* 5. Logout Button */}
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

      {/* Edit Profile Modal */}
      <EditProfileModal
        visible={isEditModalOpen}
        profile={profile}
        onClose={() => setIsEditModalOpen(false)}
        onSuccess={handleProfileUpdated}
      />
    </SafeAreaView>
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
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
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
    padding: 20,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14,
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
  editProfileBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.2,
  },
  editProfileBtnText: {
    fontSize: 12,
    fontWeight: "700",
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
    marginBottom: 12,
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
  themeOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 14,
  },
  themeIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  themeOptionEmoji: {
    fontSize: 20,
  },
  themeTextContainer: {
    flex: 1,
  },
  themeTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 3,
  },
  themeOptionTitle: {
    fontSize: 15,
  },
  activeCheckPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  activeCheckText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  themeOptionDescription: {
    fontSize: 12,
    lineHeight: 17,
  },
  logoutBtn: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  logoutBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
});