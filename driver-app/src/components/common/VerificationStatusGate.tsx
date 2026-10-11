import React from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import type { KycState } from "../../types/kyc";
import { LockIcon, ShieldCheckIcon, CheckIcon } from "../forms/AuthIcons";
import { AlertCircleIcon, RefreshIcon } from "../profile/ProfileIcons";
import { CalendarIcon, ClockIcon } from "../calendar/CalendarIcons";

interface VerificationStatusGateProps {
  pageType: "trips" | "wallet" | "calendar";
  kycState: KycState | null;
  isLoading: boolean;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export const VerificationStatusGate: React.FC<VerificationStatusGateProps> = ({
  pageType,
  kycState,
  isLoading,
  onRefresh,
  isRefreshing = false,
}) => {
  const router = useRouter();
  const { theme, isDark } = useTheme();

  if (isLoading && !kycState) {
    return (
      <View style={styles.loadingContainer}>
        <View
          style={[
            styles.loadingIconHalo,
            { backgroundColor: isDark ? "rgba(79, 70, 229, 0.15)" : "#EEF2FF" },
          ]}
        >
          <ActivityIndicator size="small" color={theme.primary} />
        </View>
        <Text style={[styles.loadingTitle, { color: theme.textPrimary }]}>
          Checking Verification Status
        </Text>
        <Text style={[styles.loadingText, { color: theme.textMuted }]}>
          Synchronizing driver profile with fleet control...
        </Text>
      </View>
    );
  }

  const rawStatus = (kycState?.status || "onboarding").toLowerCase();
  const isUnderReview = rawStatus === "under_review";
  const isRejected = rawStatus === "rejected";
  const isOnboarding = !isUnderReview && !isRejected;

  const currentStep = kycState?.kyc_current_step || 1;
  const completedCount = isUnderReview ? 5 : Math.max(0, currentStep - 1);
  const progressPercent = Math.round((completedCount / 5) * 100);

  const steps = [
    { num: 1, label: "Personal Details" },
    { num: 2, label: "Driver Selfie" },
    { num: 3, label: "Licence & ID Proofs" },
    { num: 4, label: "Nominee Details" },
    { num: 5, label: "Final Review & Submit" },
  ];

  // Tailored page-specific copy
  const pageMeta = {
    trips: {
      title: "Trip Dispatches Locked",
      desc: isUnderReview
        ? "Your onboarding dossier is under review by fleet dispatch. Once approved, assigned trips and route navigation will automatically activate."
        : isRejected
        ? `Documents require correction before trips can be assigned. Note: ${
            kycState?.rejection_reason || "Please update your submitted details."
          }`
        : "You are currently in the onboarding stage. Complete your 5-step verification to activate your driver profile and unlock assigned dispatches.",
      icon: "lock",
    },
    wallet: {
      title: "Driver Wallet Locked",
      desc: isUnderReview
        ? "Your verification documents are currently being approved. Your earnings balance and payout requests will automatically unlock once verified."
        : isRejected
        ? `Verification was rejected. Reason: ${
            kycState?.rejection_reason || "Please review and re-submit your documents."
          }`
        : "Complete your 5-step driver verification to activate your account and access earnings balance and instant payout requests.",
      icon: "lock",
    },
    calendar: {
      title: "Shift Scheduling Locked",
      desc: isUnderReview
        ? "Your verification dossier is under review. Availability calendar slots and automated shift matching will unlock as soon as dispatch grants approval."
        : isRejected
        ? `Driver verification rejected. Reason: ${
            kycState?.rejection_reason || "Please resubmit documents to enable shift scheduling."
          }`
        : "Complete your 5-step verification dossier to enable shift scheduling, calendar slot management, and automated order matching.",
      icon: "calendar",
    },
  }[pageType];

  const statusColor = isRejected
    ? theme.danger
    : isUnderReview
    ? theme.warning
    : theme.primary;

  const haloBg = isRejected
    ? isDark
      ? "rgba(239, 68, 68, 0.15)"
      : "#FEE2E2"
    : isUnderReview
    ? isDark
      ? "rgba(245, 158, 11, 0.15)"
      : "#FEF3C7"
    : isDark
    ? "rgba(79, 70, 229, 0.15)"
    : "#EEF2FF";

  const badgeBg = isRejected
    ? isDark
      ? "rgba(239, 68, 68, 0.2)"
      : "#FEE2E2"
    : isUnderReview
    ? isDark
      ? "rgba(245, 158, 11, 0.2)"
      : "#FEF3C7"
    : isDark
    ? "rgba(79, 70, 229, 0.16)"
    : "#EEF2FF";

  const badgeLabel = isRejected
    ? "ACTION REQUIRED: REJECTED"
    : isUnderReview
    ? "DOCUMENTS UNDER REVIEW"
    : "ONBOARDING IN PROGRESS";

  return (
    <View style={styles.container}>
      {/* Main Unified Status Card */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.surface,
            borderColor: isDark ? "rgba(255, 255, 255, 0.08)" : theme.border,
            shadowColor: isDark ? "#000000" : "#0F172A",
          },
        ]}
      >
        {/* Hero Top: Icon Halo & Status Pill */}
        <View style={styles.heroRow}>
          <View style={[styles.iconHalo, { backgroundColor: haloBg }]}>
            {isRejected ? (
              <AlertCircleIcon color={statusColor} size={24} />
            ) : isUnderReview ? (
              <ClockIcon color={statusColor} size={24} />
            ) : (
              <LockIcon color={statusColor} size={22} />
            )}
          </View>

          <View style={styles.heroTextCol}>
            <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                {badgeLabel}
              </Text>
            </View>

            <Text style={[styles.headline, { color: theme.textPrimary }]}>
              {pageMeta.title}
            </Text>
          </View>
        </View>

        {/* Descriptive Note */}
        <Text style={[styles.description, { color: theme.textSecondary }]}>
          {pageMeta.desc}
        </Text>

        {/* Sleek Progress Bar Section */}
        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressTitle, { color: theme.textPrimary }]}>
              Verification Progress
            </Text>
            <Text style={[styles.progressScore, { color: theme.textSecondary }]}>
              {isUnderReview ? "5 / 5 Submitted" : `Step ${currentStep} of 5`}
            </Text>
          </View>

          {/* Continuous Smooth Progress Track */}
          <View
            style={[
              styles.progressTrack,
              { backgroundColor: isDark ? "rgba(255, 255, 255, 0.08)" : "#E2E8F0" },
            ]}
          >
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${progressPercent}%`,
                  backgroundColor: isUnderReview ? theme.tertiary : theme.primary,
                },
              ]}
            />
          </View>
        </View>

        {/* Clean Step Timeline (Simple, Minimalist, No Nested Box) */}
        <View style={styles.timelineList}>
          {steps.map((step, idx) => {
            const isCompleted = isUnderReview || currentStep > step.num;
            const isCurrent = !isUnderReview && currentStep === step.num;
            const isLast = idx === steps.length - 1;

            return (
              <View key={step.num} style={styles.timelineItem}>
                {/* Node column with connecting vertical line */}
                <View style={styles.nodeCol}>
                  <View
                    style={[
                      styles.stepNode,
                      isCompleted && {
                        backgroundColor: theme.tertiary,
                        borderColor: theme.tertiary,
                      },
                      isCurrent && {
                        backgroundColor: theme.primary,
                        borderColor: isDark ? theme.primary : "#EEF2FF",
                        shadowColor: theme.primary,
                        shadowOpacity: 0.35,
                        shadowRadius: 4,
                        elevation: 2,
                      },
                      !isCompleted && !isCurrent && {
                        backgroundColor: isDark ? "rgba(255, 255, 255, 0.05)" : "#F8FAFC",
                        borderColor: isDark ? "rgba(255, 255, 255, 0.12)" : "#CBD5E1",
                      },
                    ]}
                  >
                    {isCompleted ? (
                      <CheckIcon color="#FFFFFF" size={11} />
                    ) : (
                      <Text
                        style={[
                          styles.stepNodeNum,
                          {
                            color: isCurrent ? "#FFFFFF" : theme.textMuted,
                            fontWeight: isCurrent ? "700" : "500",
                          },
                        ]}
                      >
                        {step.num}
                      </Text>
                    )}
                  </View>

                  {!isLast && (
                    <View
                      style={[
                        styles.connectorLine,
                        {
                          backgroundColor: isCompleted
                            ? theme.tertiary
                            : isDark
                            ? "rgba(255, 255, 255, 0.08)"
                            : "#E2E8F0",
                        },
                      ]}
                    />
                  )}
                </View>

                {/* Step Details Row */}
                <View style={styles.stepInfoRow}>
                  <Text
                    style={[
                      styles.stepLabelText,
                      {
                        color: isCompleted || isCurrent ? theme.textPrimary : theme.textMuted,
                        fontWeight: isCurrent ? "700" : isCompleted ? "600" : "400",
                      },
                    ]}
                  >
                    {step.label}
                  </Text>

                  {isCompleted && (
                    <View
                      style={[
                        styles.miniBadge,
                        {
                          backgroundColor: isDark
                            ? "rgba(5, 150, 105, 0.16)"
                            : "#ECFDF5",
                        },
                      ]}
                    >
                      <Text style={[styles.miniBadgeText, { color: theme.tertiary }]}>
                        Done
                      </Text>
                    </View>
                  )}

                  {isCurrent && (
                    <View
                      style={[
                        styles.miniBadge,
                        {
                          backgroundColor: isDark
                            ? "rgba(79, 70, 229, 0.18)"
                            : "#EEF2FF",
                        },
                      ]}
                    >
                      <Text style={[styles.miniBadgeText, { color: theme.primary }]}>
                        In Progress
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>

        {/* Primary Call to Action */}
        <Pressable
          onPress={() => router.push("/kyc")}
          style={({ pressed }) => [
            styles.primaryCta,
            { backgroundColor: isRejected ? theme.danger : theme.primary },
            pressed && styles.btnPressed,
          ]}
        >
          <Text style={styles.primaryCtaText}>
            {isRejected
              ? "Review & Resubmit Documents →"
              : isUnderReview
              ? "View Submitted KYC Dossier →"
              : `Complete Step ${currentStep}: ${steps[currentStep - 1]?.label || "KYC"} →`}
          </Text>
        </Pressable>

        {/* Secondary Refresh Status Button */}
        <Pressable
          onPress={onRefresh}
          disabled={isRefreshing}
          style={({ pressed }) => [
            styles.refreshBtn,
            {
              backgroundColor: isDark ? "rgba(255, 255, 255, 0.04)" : "#F8FAFC",
              borderColor: isDark ? "rgba(255, 255, 255, 0.08)" : theme.border,
            },
            pressed && styles.btnPressed,
          ]}
        >
          {isRefreshing ? (
            <ActivityIndicator size="small" color={theme.primary} />
          ) : (
            <RefreshIcon color={theme.textSecondary} size={15} />
          )}
          <Text style={[styles.refreshBtnText, { color: theme.textSecondary }]}>
            {isRefreshing ? "Checking verification status..." : "Check Approval Status"}
          </Text>
        </Pressable>
      </View>

      {/* Trust & Regulatory Sub-Banner */}
      <View style={styles.trustBanner}>
        <ShieldCheckIcon color={theme.textMuted} size={14} />
        <Text style={[styles.trustText, { color: theme.textMuted }]}>
          Verified by HireD Compliance. Transport regulations require identity check before dispatch allocation.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 32,
  },
  loadingContainer: {
    paddingVertical: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingIconHalo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  loadingTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  loadingText: {
    fontSize: 13,
  },

  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 22,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 3,
  },

  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 12,
  },
  iconHalo: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  heroTextCol: {
    flex: 1,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 14,
    marginBottom: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  headline: {
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.3,
  },

  description: {
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 18,
  },

  /* Smooth Progress Bar */
  progressSection: {
    marginBottom: 18,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  progressTitle: {
    fontSize: 12.5,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  progressScore: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 3,
  },

  /* Sleek Timeline List */
  timelineList: {
    marginBottom: 20,
    paddingLeft: 2,
  },
  timelineItem: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 38,
  },
  nodeCol: {
    width: 26,
    alignItems: "center",
  },
  stepNode: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNodeNum: {
    fontSize: 10,
  },
  connectorLine: {
    width: 2,
    height: 16,
  },
  stepInfoRow: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingLeft: 12,
  },
  stepLabelText: {
    fontSize: 13.5,
  },
  miniBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 10,
  },
  miniBadgeText: {
    fontSize: 10.5,
    fontWeight: "700",
  },

  /* Action Buttons */
  primaryCta: {
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  primaryCtaText: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  refreshBtn: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  refreshBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },

  /* Trust footer */
  trustBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 8,
  },
  trustText: {
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
  },

  btnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
});
