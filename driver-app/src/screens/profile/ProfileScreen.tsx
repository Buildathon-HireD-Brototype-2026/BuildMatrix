import React from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  SafeAreaView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useTheme, type ThemeMode } from "../../hooks/useTheme";
import { useAuthStore } from "../../store/auth.store";
import { AppHeader } from "../../components/common/AppHeader";

export default function ProfileScreen() {
  const router = useRouter();
  const { theme, isDark, mode, setThemeMode } = useTheme();
  const { user, logout } = useAuthStore();

  const handleLogout = async () => {
    try {
      await logout();
      router.replace("/login");
    } catch (err) {
      console.warn("Logout failed", err);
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
      >
        {/* Profile Card Header */}
        <View
          style={[
            styles.card,
            styles.profileCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={[styles.avatarCircle, { backgroundColor: theme.primary }]}>
            <Text style={[styles.avatarInitial, { color: theme.onPrimary }]}>
              {user?.name ? user.name.charAt(0).toUpperCase() : "D"}
            </Text>
          </View>

          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: theme.textPrimary }]}>
              {user?.name || "Driver Partner"}
            </Text>
            <Text style={[styles.profilePhone, { color: theme.textSecondary }]}>
              {user?.phone || "+91 ••••• •••••"}
            </Text>

            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.verifiedBadge,
                  {
                    backgroundColor: isDark
                      ? "rgba(81, 223, 142, 0.15)"
                      : theme.tertiaryContainer,
                  },
                ]}
              >
                <Text style={[styles.verifiedText, { color: theme.tertiary }]}>
                  ✓ VERIFIED DRIVER
                </Text>
              </View>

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

        {/* Appearance & Theme Section */}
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

        {/* Assigned Vehicle & Fleet Info */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Assigned Vehicle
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
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
              Vehicle Model
            </Text>
            <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
              Tata Prima 5530.S (Heavy Truck)
            </Text>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
              Plate Registration
            </Text>
            <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
              KL-07-CJ-8421
            </Text>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
              Documents Status
            </Text>
            <Text style={[styles.infoValue, { color: theme.tertiary }]}>
              All Approved (Valid till 2027)
            </Text>
          </View>
        </View>

        {/* Logout Button */}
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
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontSize: 26,
    fontWeight: "800",
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 2,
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
  },
  verifiedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: "800",
  },
  ratingBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  ratingText: {
    fontSize: 10,
    fontWeight: "800",
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  sectionSubtitle: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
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
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: "500",
  },
  infoValue: {
    fontSize: 13,
    fontWeight: "700",
  },
  divider: {
    height: 1,
    marginVertical: 10,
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