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
import { FileTextIcon } from "../kyc/KycIcons";

interface VerificationStatusGateProps {
  pageType: "trips" | "wallet";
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
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loadingText, { color: theme.textSecondary }]}>
          Checking driver verification status...
        </Text>
      </View>
    );
  }

  const rawStatus = (kycState?.status || "onboarding").toLowerCase();
  const isUnderReview = rawStatus === "under_review";
  const isRejected = rawStatus === "rejected";
  const isOnboarding = !isUnderReview && !isRejected;

  const currentStep = kycState?.kyc_current_step || 1;

  const steps = [
    { num: 1, label: "Personal Details" },
    { num: 2, label: "Driver Selfie" },
    { num: 3, label: "Licence & ID Proofs" },
    { num: 4, label: "Nominee Details" },
    { num: 5, label: "Final Review & Submit" },
  ];

  const pageTitle = pageType === "trips" ? "Trip Dispatches Locked" : "Driver Wallet Locked";
  const pageFeature = pageType === "trips" ? "assigned dispatches, route navigation, and trip history" : "available balance, payout requests, and transaction history";

  const statusColor = isRejected
    ? theme.danger
    : isUnderReview
    ? theme.warning
    : theme.primary;

  const badgeBg = isRejected
    ? isDark
      ? "rgba(239, 68, 68, 0.2)"
      : "#FEE2E2"
    : isUnderReview
    ? isDark
      ? "rgba(245, 158, 11, 0.2)"
      : "#FEF3C7"
    : isDark
    ? "rgba(79, 70, 229, 0.2)"
    : "#EEF2FF";

  const badgeText = isRejected
    ? "VERIFICATION REJECTED"
    : isUnderReview
    ? "KYC UNDER REVIEW"
    : "ONBOARDING IN PROGRESS";

  return (
    <View style={styles.container}>
      {/* Verification Status Container Card */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.surface,
            borderColor: statusColor,
            shadowColor: isDark ? "#000000" : statusColor,
          },
        ]}
      >
        {/* Status Badge */}
        <View style={styles.badgeRow}>
          <View style={[styles.badge, { backgroundColor: badgeBg }]}>
            {isRejected ? (
              <AlertCircleIcon color={statusColor} size={15} />
            ) : isUnderReview ? (
              <ShieldCheckIcon color={statusColor} size={15} />
            ) : (
              <LockIcon color={statusColor} size={15} />
            )}
            <Text style={[styles.badgeText, { color: statusColor }]}>
              {badgeText}
            </Text>
          </View>
        </View>

        {/* Feature Lock Title */}
        <Text style={[styles.headline, { color: theme.textPrimary }]}>
          {pageTitle}
        </Text>

        {/* Explanatory Description */}
        <Text style={[styles.description, { color: theme.textSecondary }]}>
          {isRejected
            ? `Your verification documents require correction before you can access ${pageFeature}. Reason: ${
                kycState?.rejection_reason || "Document details require re-verification."
              }`
            : isUnderReview
            ? `Your verification dossier is currently under review by fleet operations. To maintain transport safety and regulatory compliance, ${pageFeature} will automatically unlock once your documents are approved.`
            : `You are currently in the onboarding stage. Complete your 5-step verification dossier to activate your driver profile and unlock ${pageFeature}.`}
        </Text>

        {/* 5-Step Verification Checklist Indicator */}
        <View
          style={[
            styles.stepsBox,
            {
              backgroundColor: isDark
                ? "rgba(15, 23, 42, 0.6)"
                : "rgba(248, 250, 252, 0.9)",
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.stepsHeader}>
            <Text style={[styles.stepsTitle, { color: theme.textPrimary }]}>
              Verification Progress
            </Text>
            <Text style={[styles.stepsSubtitle, { color: theme.textMuted }]}>
              {isUnderReview
                ? "All 5 steps submitted"
                : `Step ${Math.min(currentStep, 5)} of 5`}
            </Text>
          </View>

          <View style={styles.stepsList}>
            {steps.map((step) => {
              const isCompleted = isUnderReview || currentStep > step.num;
              const isCurrent = !isUnderReview && currentStep === step.num;

              return (
                <View key={step.num} style={styles.stepItem}>
                  <View
                    style={[
                      styles.stepIconDot,
                      {
                        backgroundColor: isCompleted
                          ? theme.tertiary
                          : isCurrent
                          ? theme.primary
                          : isDark
                          ? "rgba(100, 116, 139, 0.25)"
                          : "#E2E8F0",
                      },
                    ]}
                  >
                    {isCompleted ? (
                      <CheckIcon color="#FFFFFF" size={10} />
                    ) : (
                      <Text
                        style={[
                          styles.stepNumText,
                          {
                            color: isCurrent
                              ? "#FFFFFF"
                              : theme.textMuted,
                          },
                        ]}
                      >
                        {step.num}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.stepLabel,
                      {
                        color: isCompleted
                          ? theme.textPrimary
                          : isCurrent
                          ? theme.primary
                          : theme.textMuted,
                        fontWeight: isCurrent ? "700" : isCompleted ? "600" : "500",
                      },
                    ]}
                  >
                    {step.label}
                  </Text>
                  {isCompleted && (
                    <Text style={[styles.stepStatusBadge, { color: theme.tertiary }]}>
                      Done
                    </Text>
                  )}
                  {isCurrent && (
                    <Text style={[styles.stepStatusBadge, { color: theme.primary }]}>
                      In Progress
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Primary Action Button */}
        <Pressable
          onPress={() => router.push("/kyc")}
          style={({ pressed }) => [
            styles.ctaButton,
            { backgroundColor: isRejected ? theme.danger : theme.primary },
            pressed && styles.btnPressed,
          ]}
        >
          <Text style={styles.ctaButtonText}>
            {isRejected
              ? "Review & Resubmit Documents →"
              : isUnderReview
              ? "View Submitted KYC Dossier →"
              : "Complete Driver Verification →"}
          </Text>
        </Pressable>

        {/* Refresh Status Action */}
        <Pressable
          onPress={onRefresh}
          disabled={isRefreshing}
          style={({ pressed }) => [
            styles.refreshButton,
            { borderColor: theme.border },
            pressed && styles.btnPressed,
          ]}
        >
          {isRefreshing ? (
            <ActivityIndicator size="small" color={theme.primary} />
          ) : (
            <RefreshIcon color={theme.textSecondary} size={15} />
          )}
          <Text style={[styles.refreshButtonText, { color: theme.textSecondary }]}>
            {isRefreshing ? "Checking verification status..." : "Check Verification Status"}
          </Text>
        </Pressable>

        {/* Compliance Footer Note */}
        <View style={styles.complianceNote}>
          <FileTextIcon color={theme.textMuted} size={14} />
          <Text style={[styles.complianceText, { color: theme.textMuted }]}>
            Transport Authority safety regulations require an active, verified driver identity before trip dispatch and payment distribution.
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },
  loadingContainer: {
    paddingVertical: 64,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: "500",
  },
  card: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 20,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 3,
  },
  badgeRow: {
    flexDirection: "row",
    marginBottom: 14,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  headline: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 20,
  },
  stepsBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 20,
  },
  stepsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(148, 163, 184, 0.3)",
  },
  stepsTitle: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  stepsSubtitle: {
    fontSize: 12,
    fontWeight: "600",
  },
  stepsList: {
    gap: 10,
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stepIconDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: {
    fontSize: 10,
    fontWeight: "700",
  },
  stepLabel: {
    fontSize: 13,
    flex: 1,
  },
  stepStatusBadge: {
    fontSize: 11,
    fontWeight: "700",
  },
  ctaButton: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  ctaButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  refreshButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  refreshButtonText: {
    fontSize: 13,
    fontWeight: "600",
  },
  complianceNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(148, 163, 184, 0.3)",
  },
  complianceText: {
    fontSize: 11,
    lineHeight: 16,
    flex: 1,
  },
  btnPressed: {
    opacity: 0.8,
  },
});
