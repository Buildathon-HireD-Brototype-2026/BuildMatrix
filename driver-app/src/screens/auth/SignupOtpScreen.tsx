import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  ActivityIndicator,
  Keyboard,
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

import { useTheme } from "../../context/ThemeContext";
import {
  verifyDriverOtp,
  sendDriverOtp,
  getDriverAuthSettings,
} from "../../services/signup.service";
import { useSignupStore } from "../../store/signup.store";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SparklesIcon } from "../../components/forms/AuthIcons";
import { AuthHeader, AuthTopBar } from "../../components/forms/AuthHeader";

const OTP_LENGTH = 6;

export default function SignupOtpScreen() {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const phone = useSignupStore((state) => state.phone);
  const setPhoneVerified = useSignupStore((state) => state.setPhoneVerified);
  const otpVerificationEnabled = useSignupStore(
    (state) => state.otpVerificationEnabled
  );
  const demoOtp = useSignupStore((state) => state.demoOtp);
  const setAuthSettings = useSignupStore((state) => state.setAuthSettings);

  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [activeBoxIndex, setActiveBoxIndex] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(30);

  const inputRefs = useRef<Array<TextInput | null>>([]);
  const scrollViewRef = useRef<ScrollView>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const scrollToField = useCallback((yOffset: number) => {
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({ y: yOffset, animated: true });
    }, 120);
  }, []);

  // Redirect back if user lands here without a phone number (mount check only)
  useEffect(() => {
    const currentPhone = useSignupStore.getState().phone;
    if (!currentPhone) {
      router.replace("/signup-phone");
    }
  }, []);

  // Resend countdown timer
  useEffect(() => {
    if (timerSeconds <= 0) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerSeconds]);

  // Auto-focus first box on screen mount
  useEffect(() => {
    const timer = setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 250);
    return () => clearTimeout(timer);
  }, []);

  // Fetch latest driver auth settings from server
  useEffect(() => {
    getDriverAuthSettings()
      .then((res) => {
        if (res && res.data) {
          setAuthSettings({
            otpVerificationEnabled: res.data.otpVerificationEnabled,
            demoOtp: res.data.demoOtp || "123456",
          });
        }
      })
      .catch(() => {
        // Fallback to store
      });
  }, [setAuthSettings]);

  const handleOtpChange = (value: string, index: number) => {
    if (errorMessage) setErrorMessage("");

    // Handle full paste
    if (value.length > 1) {
      const pastedDigits = value.replace(/\D/g, "").slice(0, OTP_LENGTH).split("");
      const newOtp = [...otp];
      pastedDigits.forEach((digit, i) => {
        newOtp[i] = digit;
      });
      setOtp(newOtp);
      const nextIndex = Math.min(pastedDigits.length, OTP_LENGTH - 1);
      inputRefs.current[nextIndex]?.focus();

      if (pastedDigits.length === OTP_LENGTH) {
        submitOtp(pastedDigits.join(""));
      }
      return;
    }

    const digit = value.replace(/\D/g, "");
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);

    // Auto-advance
    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit if last digit filled
    if (digit && index === OTP_LENGTH - 1) {
      const fullCode = newOtp.join("");
      if (fullCode.length === OTP_LENGTH) {
        submitOtp(fullCode);
      }
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const submitOtp = async (codeToVerify?: string) => {
    Keyboard.dismiss();
    const code = codeToVerify || otp.join("");
    if (code.length !== OTP_LENGTH) {
      setErrorMessage("Please enter all 6 digits.");
      return;
    }

    try {
      setIsLoading(true);
      if (errorMessage) setErrorMessage("");

      await verifyDriverOtp({
        phone,
        otp_code: code,
      });

      setPhoneVerified(true);
      router.replace("/signup-details");
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ||
        error?.response?.data?.error?.message ||
        "Invalid code. Please try again.";
      setErrorMessage(typeof msg === "string" ? msg : "Verification failed.");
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
      setOtp(Array(OTP_LENGTH).fill(""));
      inputRefs.current[0]?.focus();
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ||
        error?.response?.data?.error?.message ||
        "Unable to resend code.";
      setErrorMessage(typeof msg === "string" ? msg : "Failed to resend.");
    } finally {
      setIsResending(false);
    }
  };

  const handleQuickFillDemo = () => {
    const code = (demoOtp || "123456").trim().slice(0, OTP_LENGTH);
    const demoDigits = code.split("");
    while (demoDigits.length < OTP_LENGTH) {
      demoDigits.push("0");
    }
    setOtp(demoDigits);
    submitOtp(code);
  };

  const formattedPhone = phone
    ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`
    : "";

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 16 : 0}
    >
      <AuthTopBar onBack={() => router.back()} />
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={[
          styles.scrollContent,
          {
            justifyContent: keyboardHeight > 0 ? "flex-start" : "center",
            paddingBottom: keyboardHeight > 0
              ? (Platform.OS === "ios" ? 120 : 140)
              : Math.max(insets.bottom, 20) + 16,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        bounces={Platform.OS === "ios"}
        overScrollMode="never"
      >
        <View style={styles.centerWrapper}>
          {/* Header */}
          <AuthHeader
            title="Enter Code"
            subtitle={`Sent to ${formattedPhone}`}
            stepNumber={2}
            totalSteps={3}
            compact={keyboardHeight > 0}
            hideTopActions
          />

          {/* Admin Bypass Notification & One-tap Fill Button (Strict Mode: hidden) */}
          {!keyboardHeight && !otpVerificationEnabled ? (
            <View style={styles.bypassContainer}>
              <View
                style={[
                  styles.bypassBanner,
                  {
                    backgroundColor: isDark
                      ? "rgba(234, 179, 8, 0.12)"
                      : "rgba(254, 240, 138, 0.45)",
                    borderColor: isDark
                      ? "rgba(234, 179, 8, 0.35)"
                      : "#FACC15",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.bypassBadgeTitle,
                    { color: isDark ? "#FACC15" : "#A16207" },
                  ]}
                >
                  ⚡ Verification Bypass Enabled by Admin
                </Text>
                <Text
                  style={[
                    styles.bypassBadgeSubtitle,
                    { color: theme.textSecondary },
                  ]}
                >
                  Admin Setup OTP:{" "}
                  <Text
                    style={[
                      styles.bypassOtpCode,
                      { color: isDark ? "#FEF08A" : "#854D0E" },
                    ]}
                  >
                    {demoOtp || "123456"}
                  </Text>
                </Text>
              </View>

              <Pressable
                onPress={handleQuickFillDemo}
                style={({ pressed }) => [
                  styles.demoFillBtn,
                  {
                    backgroundColor: isDark
                      ? "rgba(80, 85, 247, 0.15)"
                      : theme.primaryContainer,
                    borderColor: theme.primary,
                  },
                  pressed && { opacity: 0.75 },
                ]}
              >
                <SparklesIcon color={theme.primary} size={14} />
                <Text style={[styles.demoFillText, { color: theme.primary }]}>
                  Fill Admin OTP ({demoOtp || "123456"})
                </Text>
              </Pressable>
            </View>
          ) : null}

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
            <View style={styles.form}>
              {/* 6-Box Pin Input */}
              <View style={styles.otpGrid}>
                {Array.from({ length: OTP_LENGTH }).map((_, idx) => {
                  const isFocused = activeBoxIndex === idx;
                  const hasValue = !!otp[idx];

                  return (
                    <TextInput
                      key={idx}
                      ref={(ref) => {
                        inputRefs.current[idx] = ref;
                      }}
                      value={otp[idx]}
                      onChangeText={(val) => handleOtpChange(val, idx)}
                      onKeyPress={(e) => handleKeyPress(e, idx)}
                      onFocus={() => {
                        setActiveBoxIndex(idx);
                        scrollToField(30);
                      }}
                      keyboardType="number-pad"
                      maxLength={idx === 0 ? OTP_LENGTH : 1}
                      selectTextOnFocus
                      style={[
                        styles.otpBox,
                        {
                          backgroundColor: isFocused
                            ? isDark
                              ? "rgba(80, 85, 247, 0.12)"
                              : "rgba(80, 85, 247, 0.05)"
                            : hasValue
                            ? isDark
                              ? "rgba(5, 150, 105, 0.08)"
                              : "rgba(5, 150, 105, 0.04)"
                            : isDark
                            ? theme.surfaceElevated
                            : theme.surfaceContainer,
                          borderColor: errorMessage
                            ? theme.error
                            : isFocused
                            ? theme.primary
                            : hasValue
                            ? theme.tertiary
                            : theme.border,
                          borderWidth: isFocused ? 2 : hasValue ? 1.5 : 1.2,
                          color: theme.textPrimary,
                          shadowColor: theme.primary,
                          shadowOpacity: isFocused ? 0.25 : 0,
                          shadowRadius: 5,
                          elevation: isFocused ? 3 : 0,
                        },
                      ]}
                      editable={!isLoading}
                    />
                  );
                })}
              </View>

              {/* Error Message */}
              {errorMessage ? (
                <View
                  style={[
                    styles.errorBanner,
                    {
                      backgroundColor: isDark
                        ? "rgba(255, 180, 171, 0.12)"
                        : theme.errorLight,
                      borderColor: theme.error,
                    },
                  ]}
                >
                  <Text style={[styles.errorText, { color: theme.error }]}>
                    {errorMessage}
                  </Text>
                </View>
              ) : null}

              {/* Submit Button */}
              <Pressable
                onPress={() => submitOtp()}
                disabled={isLoading || otp.join("").length !== OTP_LENGTH}
                style={({ pressed }) => [
                  styles.submitButton,
                  { backgroundColor: theme.primary },
                  pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
                  (otp.join("").length !== OTP_LENGTH || isLoading) &&
                    styles.submitButtonDisabled,
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>
                    Verify Code →
                  </Text>
                )}
              </Pressable>

              {/* Resend Link */}
              <View style={styles.resendRow}>
                {timerSeconds > 0 ? (
                  <Text style={[styles.resendTimerText, { color: theme.textSecondary }]}>
                    Resend in {timerSeconds}s
                  </Text>
                ) : (
                  <Pressable
                    onPress={handleResendOtp}
                    disabled={isResending || isLoading}
                    hitSlop={8}
                  >
                    {isResending ? (
                      <ActivityIndicator size="small" color={theme.primary} />
                    ) : (
                      <Text style={[styles.resendLink, { color: theme.primary }]}>
                        Resend Code
                      </Text>
                    )}
                  </Pressable>
                )}
              </View>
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
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  centerWrapper: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  bypassContainer: {
    marginBottom: 14,
    alignItems: "center",
    gap: 8,
    width: "100%",
  },
  bypassBanner: {
    width: "100%",
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: "center",
    gap: 2,
  },
  bypassBadgeTitle: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  bypassBadgeSubtitle: {
    fontSize: 12,
    fontWeight: "500",
  },
  bypassOtpCode: {
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
  },
  demoFillBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    alignSelf: "center",
  },
  demoFillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  cardContainer: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 20,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  form: {
    gap: 16,
  },
  otpGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
    marginVertical: 6,
  },
  otpBox: {
    flex: 1,
    maxWidth: 48,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1.2,
    textAlign: "center",
    fontSize: 22,
    fontWeight: "700",
  },
  errorBanner: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  submitButton: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  resendRow: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  resendTimerText: {
    fontSize: 13,
    fontWeight: "500",
  },
  resendLink: {
    fontSize: 13,
    fontWeight: "700",
  },
});