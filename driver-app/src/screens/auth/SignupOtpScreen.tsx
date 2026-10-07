import { useState, useEffect } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import axios from "axios";

import { useTheme } from "../../context/ThemeContext";
import {
  sendDriverOtp,
  verifyDriverOtp,
} from "../../services/signup.service";
import { useSignupStore } from "../../store/signup.store";
import {
  ArrowLeftIcon,
  LockIcon,
  ShieldCheckIcon,
} from "../../components/forms/AuthIcons";

export default function SignupOtpScreen() {
  const { theme, isDark } = useTheme();
  const phone = useSignupStore((state) => state.phone);
  const setPhoneVerified = useSignupStore((state) => state.setPhoneVerified);

  const [otp, setOtp] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(30);
  const [isOtpFocused, setIsOtpFocused] = useState(false);

  // If phone is missing, go back to step 1
  useEffect(() => {
    if (!phone) {
      router.replace("/signup-phone");
    }
  }, [phone]);

  // Resend countdown timer
  useEffect(() => {
    if (timerSeconds <= 0) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerSeconds]);

  const handleVerifyOtp = async () => {
    const trimmedOtp = otp.trim();
    setErrorMessage("");

    if (trimmedOtp.length !== 6) {
      setErrorMessage("Please enter the complete 6-digit code.");
      return;
    }

    try {
      setIsLoading(true);
      await verifyDriverOtp({
        phone,
        otp_code: trimmedOtp,
      });

      setPhoneVerified(true);
      router.replace("/signup-details");
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message =
          error.response?.data?.error?.message ??
          "Invalid OTP. Please check the code and try again.";
        setErrorMessage(message);
      } else {
        setErrorMessage("Something went wrong. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (timerSeconds > 0 || isResending || isLoading) return;
    setErrorMessage("");

    try {
      setIsResending(true);
      await sendDriverOtp({ phone });
      setTimerSeconds(30);
    } catch (error: any) {
      const msg =
        error?.response?.data?.error?.message ||
        "Unable to resend OTP. Please try again.";
      setErrorMessage(msg);
    } finally {
      setIsResending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centerWrapper}>
          {/* Top Bar with Back Button */}
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.back()}
              disabled={isLoading}
              style={[
                styles.backButton,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <ArrowLeftIcon color={theme.textPrimary} size={18} />
              <Text style={[styles.backText, { color: theme.textPrimary }]}>
                Change Number
              </Text>
            </Pressable>

            {/* Stepper Pill */}
            <View
              style={[
                styles.stepPill,
                {
                  backgroundColor: theme.primaryLight,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text style={[styles.stepPillText, { color: theme.primary }]}>
                STEP 2 OF 3
              </Text>
            </View>
          </View>

          {/* Stepper Progress Bar */}
          <View
            style={[
              styles.progressBarTrack,
              { backgroundColor: theme.surfaceVariant },
            ]}
          >
            <View
              style={[
                styles.progressBarFill,
                { width: "66.6%", backgroundColor: theme.primary },
              ]}
            />
          </View>

          {/* Elevated Surface Card */}
          <View
            style={[
              styles.cardContainer,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                shadowColor: isDark ? "#000000" : "#0F172A",
              },
            ]}
          >
            {/* Header */}
            <View style={styles.cardHeader}>
              <View
                style={[
                  styles.iconBadge,
                  { backgroundColor: theme.primaryLight },
                ]}
              >
                <LockIcon color={theme.primary} size={24} />
              </View>

              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Enter Security Code
              </Text>

              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                We sent a 6-digit confirmation code to{" "}
                <Text style={{ fontWeight: "700", color: theme.textPrimary }}>
                  +91 {phone || "XXXXXXXXXX"}
                </Text>
              </Text>
            </View>

            {/* Form */}
            <View style={styles.form}>
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textPrimary }]}>
                  6-Digit OTP Code
                </Text>

                <View
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: isDark
                        ? theme.surfaceElevated
                        : theme.surface,
                      borderColor: errorMessage
                        ? theme.error
                        : isOtpFocused
                          ? theme.primary
                          : theme.border,
                    },
                  ]}
                >
                  <TextInput
                    value={otp}
                    onChangeText={(value) => {
                      const digitsOnly = value.replace(/\D/g, "");
                      setOtp(digitsOnly.slice(0, 6));
                      setErrorMessage("");
                    }}
                    onFocus={() => setIsOtpFocused(true)}
                    onBlur={() => setIsOtpFocused(false)}
                    placeholder="• • • • • •"
                    placeholderTextColor={theme.textMuted}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoFocus
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.otpInput,
                      { color: theme.textPrimary },
                    ]}
                    editable={!isLoading}
                  />
                </View>
              </View>

              {/* Error Message */}
              {errorMessage ? (
                <View
                  style={[
                    styles.errorContainer,
                    {
                      backgroundColor: theme.errorLight,
                      borderColor: theme.error,
                    },
                  ]}
                >
                  <Text style={[styles.errorText, { color: theme.error }]}>
                    {errorMessage}
                  </Text>
                </View>
              ) : null}

              {/* Resend Action */}
              <View style={styles.resendContainer}>
                {timerSeconds > 0 ? (
                  <Text
                    style={[
                      styles.resendTimerText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Resend code in{" "}
                    <Text
                      style={{ fontWeight: "700", color: theme.textPrimary }}
                    >
                      {timerSeconds}s
                    </Text>
                  </Text>
                ) : (
                  <Pressable
                    onPress={handleResendOtp}
                    disabled={isResending || isLoading}
                    style={styles.resendPressable}
                  >
                    {isResending ? (
                      <ActivityIndicator
                        size="small"
                        color={theme.primary}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.resendActiveText,
                          { color: theme.primary },
                        ]}
                      >
                        Resend Code
                      </Text>
                    )}
                  </Pressable>
                )}
              </View>

              {/* Action Button */}
              <Pressable
                onPress={handleVerifyOtp}
                disabled={isLoading || otp.length !== 6}
                style={({ pressed }) => [
                  styles.actionButton,
                  { backgroundColor: theme.primary },
                  pressed && styles.actionButtonPressed,
                  (isLoading || otp.length !== 6) &&
                    styles.actionButtonDisabled,
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.actionButtonText}>
                    Verify & Continue
                  </Text>
                )}
              </Pressable>
            </View>
          </View>

          {/* Security Footer */}
          <View style={styles.trustFooter}>
            <ShieldCheckIcon color={theme.textMuted} size={15} />
            <Text style={[styles.trustText, { color: theme.textMuted }]}>
              Secure Two-Factor Authentication • HireD TMS
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 36,
  },

  centerWrapper: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },

  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },

  backText: {
    fontSize: 13,
    fontWeight: "600",
  },

  stepPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },

  stepPillText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
  },

  progressBarTrack: {
    height: 4,
    borderRadius: 2,
    marginBottom: 20,
    overflow: "hidden",
  },

  progressBarFill: {
    height: "100%",
    borderRadius: 2,
  },

  cardContainer: {
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 24,
    paddingVertical: 28,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 5,
  },

  cardHeader: {
    marginBottom: 24,
  },

  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },

  title: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.3,
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 14,
    lineHeight: 21,
  },

  form: {
    gap: 18,
  },

  field: {
    gap: 8,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
  },

  inputContainer: {
    height: 56,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },

  otpInput: {
    width: "100%",
    height: "100%",
    textAlign: "center",
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: 16,
  },

  errorContainer: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },

  errorText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
  },

  resendContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },

  resendTimerText: {
    fontSize: 13,
  },

  resendPressable: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },

  resendActiveText: {
    fontSize: 14,
    fontWeight: "700",
  },

  actionButton: {
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    shadowColor: "#4F46E5",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },

  actionButtonPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },

  actionButtonDisabled: {
    opacity: 0.6,
  },

  actionButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.2,
  },

  trustFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 24,
  },

  trustText: {
    fontSize: 12,
    fontWeight: "500",
  },
});