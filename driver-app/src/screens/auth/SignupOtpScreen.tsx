import { useState, useEffect } from "react";
import {
  ActivityIndicator,
  Image,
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
import { ArrowLeftIcon } from "../../components/forms/AuthIcons";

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

  useEffect(() => {
    if (!phone) {
      router.replace("/signup-phone");
    }
  }, [phone]);

  useEffect(() => {
    if (timerSeconds <= 0) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerSeconds]);

  const handleVerifyOtp = async (codeToVerify?: string) => {
    const trimmedOtp = (codeToVerify || otp).trim();
    if (errorMessage) setErrorMessage("");

    if (trimmedOtp.length !== 6) {
      setErrorMessage("Please enter the 6-digit code.");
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
    if (errorMessage) setErrorMessage("");

    try {
      setIsResending(true);
      await sendDriverOtp({ phone });
      setTimerSeconds(30);
    } catch (error: any) {
      const msg =
        error?.response?.data?.error?.message ||
        "Unable to resend code. Please try again.";
      setErrorMessage(msg);
    } finally {
      setIsResending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        bounces={Platform.OS === "ios"}
        overScrollMode="never"
      >
        <View style={styles.centerWrapper}>
          {/* Back Action */}
          <Pressable
            onPress={() => router.back()}
            disabled={isLoading}
            style={styles.backButton}
            hitSlop={8}
          >
            <ArrowLeftIcon color={theme.textPrimary} size={18} />
            <Text style={[styles.backText, { color: theme.textPrimary }]}>
              Change Number
            </Text>
          </Pressable>

          {/* Official Brand Logo */}
          <View style={styles.brandSection}>
            <View
              style={[
                styles.logoWrapper,
                {
                  backgroundColor: isDark ? theme.surfaceElevated : "#FFFFFF",
                  borderColor: isDark ? "rgba(255, 255, 255, 0.12)" : theme.border,
                },
              ]}
            >
              <Image
                source={require("../../../assets/images/hired-logo.png")}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
          </View>

          {/* Clean Card */}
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
            <View style={styles.cardHeader}>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Enter Code
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Sent to +91 {phone}
              </Text>
            </View>

            {/* Form */}
            <View style={styles.form}>
              <View style={styles.field}>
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
                      const digitsOnly = value.replace(/\D/g, "").slice(0, 6);
                      setOtp(digitsOnly);
                      if (errorMessage) setErrorMessage("");
                      if (digitsOnly.length === 6) {
                        handleVerifyOtp(digitsOnly);
                      }
                    }}
                    onFocus={() => setIsOtpFocused(true)}
                    onBlur={() => setIsOtpFocused(false)}
                    placeholder="• • • • • •"
                    placeholderTextColor={theme.textMuted}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoFocus
                    returnKeyType="done"
                    onSubmitEditing={() => handleVerifyOtp()}
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    autoCapitalize="none"
                    autoCorrect={false}
                    spellCheck={false}
                    style={[styles.otpInput, { color: theme.textPrimary }]}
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
                    Resend in {timerSeconds}s
                  </Text>
                ) : (
                  <Pressable
                    onPress={handleResendOtp}
                    disabled={isResending || isLoading}
                    style={styles.resendPressable}
                    hitSlop={8}
                  >
                    {isResending ? (
                      <ActivityIndicator size="small" color={theme.primary} />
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
                onPress={() => handleVerifyOtp()}
                disabled={isLoading || otp.length !== 6}
                style={({ pressed }) => [
                  styles.actionButton,
                  { backgroundColor: theme.primary },
                  pressed && styles.actionButtonPressed,
                  (isLoading || otp.length !== 6) && styles.actionButtonDisabled,
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.actionButtonText}>Verify & Continue</Text>
                )}
              </Pressable>
            </View>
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
    paddingVertical: 32,
  },

  centerWrapper: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    marginBottom: 8,
    alignSelf: "flex-start",
  },

  brandSection: {
    alignItems: "center",
    marginBottom: 18,
  },

  logoWrapper: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },

  logoImage: {
    width: 148,
    height: 50,
  },

  backText: {
    fontSize: 13,
    fontWeight: "600",
  },

  cardContainer: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 22,
    paddingVertical: 24,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
  },

  cardHeader: {
    marginBottom: 20,
  },

  title: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.2,
    marginBottom: 4,
  },

  subtitle: {
    fontSize: 13,
  },

  form: {
    gap: 16,
  },

  field: {
    gap: 6,
  },

  inputContainer: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  otpInput: {
    width: "100%",
    height: "100%",
    textAlign: "center",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 14,
  },

  errorContainer: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },

  errorText: {
    fontSize: 13,
    lineHeight: 18,
  },

  resendContainer: {
    alignItems: "center",
    justifyContent: "center",
  },

  resendTimerText: {
    fontSize: 13,
  },

  resendPressable: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },

  resendActiveText: {
    fontSize: 13,
    fontWeight: "700",
  },

  actionButton: {
    height: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },

  actionButtonPressed: {
    opacity: 0.88,
  },

  actionButtonDisabled: {
    opacity: 0.6,
  },

  actionButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});