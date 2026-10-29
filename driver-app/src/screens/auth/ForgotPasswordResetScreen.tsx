import React, { useState, useRef, useCallback, useEffect } from "react";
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
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useTheme } from "../../context/ThemeContext";
import { useForgotPasswordStore } from "../../store/forgot-password.store";
import { resetPassword, forgotPassword } from "../../services/auth.service";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormData,
} from "../../validation/forgotPassword.schema";
import {
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  CheckCircleFilledIcon,
  XCircleIcon,
  SparklesIcon,
} from "../../components/forms/AuthIcons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthHeader, AuthTopBar } from "../../components/forms/AuthHeader";

export default function ForgotPasswordResetScreen() {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  // Read phone and bypass info securely from in-memory Zustand store
  // (Prevents sensitive data like phone or OTP from appearing in URL query parameters)
  const storePhone = useForgotPasswordStore((state) => state.phone);
  const storeBypass = useForgotPasswordStore((state) => state.isBypassActive);
  const storeDemoOtp = useForgotPasswordStore((state) => state.demoOtp);

  const phone = storePhone || "";
  const isBypassActive = storeBypass;
  const demoOtp = (storeDemoOtp || "").trim() || "123456";

  // Redirect back if user lands here directly without submitting phone first
  useEffect(() => {
    if (!storePhone) {
      router.replace("/forgot-password-phone");
    }
  }, [storePhone]);

  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(30);
  const [serverError, setServerError] = useState("");
  const [serverSuccess, setServerSuccess] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isOtpFocused, setIsOtpFocused] = useState(false);
  const [isNewPasswordFocused, setIsNewPasswordFocused] = useState(false);
  const [isConfirmPasswordFocused, setIsConfirmPasswordFocused] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const otpInputRef = useRef<TextInput>(null);
  const newPasswordInputRef = useRef<TextInput>(null);
  const confirmPasswordInputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  // Resend countdown timer (30s delay)
  useEffect(() => {
    if (timerSeconds <= 0) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerSeconds]);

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

  const {
    control,
    handleSubmit,
    clearErrors,
    setValue,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      phone: phone,
      otp: "",
      newPassword: "",
      confirmPassword: "",
    },
    mode: "onChange",
  });

  // One-tap fill for bypass mode — matches the signup OTP screen pattern
  const handleQuickFillDemo = () => {
    const code = demoOtp.slice(0, 6);
    setValue("otp", code, { shouldValidate: true });
    if (serverError) setServerError("");
  };

  const handleResetPassword = async (data: ForgotPasswordFormData) => {
    Keyboard.dismiss();
    if (serverError) setServerError("");
    if (serverSuccess) setServerSuccess("");

    setIsLoading(true);

    try {
      await resetPassword({
        phone: phone,
        otp: data.otp,
        newPassword: data.newPassword,
        confirmPassword: data.confirmPassword,
      });

      setServerSuccess("Password reset successfully! Redirecting to login...");
      useForgotPasswordStore.getState().reset();

      // Redirect to login after a brief delay
      setTimeout(() => {
        router.replace({ pathname: "/login", params: { reset: "true" } });
      }, 800);
    } catch (error: any) {
      console.error("❌ [ForgotPasswordResetScreen] Error:", error);
      const resData = error?.response?.data;
      let rawMsg =
        resData?.message ||
        resData?.error?.message ||
        (typeof resData?.error === "string" ? resData.error : null);

      if (rawMsg && typeof rawMsg === "string") {
        setServerError(rawMsg);
      } else if (error?.code === "ECONNABORTED" || error?.message?.includes("timeout")) {
        setServerError("Request timed out. Please verify server is running.");
      } else if (error?.code === "ERR_NETWORK" || !error?.response) {
        setServerError("Unable to connect to server. Please check your network.");
      } else {
        setServerError("Failed to reset password. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (isResending || timerSeconds > 0) return;
    if (serverError) setServerError("");

    setIsResending(true);
    try {
      await forgotPassword(phone);
      setServerError("");
      setServerSuccess("OTP resent successfully.");
      setTimerSeconds(30);
      setTimeout(() => {
        setServerSuccess((prev) => (prev === "OTP resent successfully." ? "" : prev));
      }, 4000);
    } catch (error: any) {
      const resData = error?.response?.data;
      const rawMsg = resData?.message || resData?.error?.message;
      setServerError(rawMsg || "Failed to resend OTP. Please try again.");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 16 : 0}
    >
      <AuthTopBar onBack={() => router.replace("/login")} />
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
          <AuthHeader
            title="Reset Password"
            subtitle={`Enter the OTP sent to ${phone ? "+91 " + phone : "your phone"} and set a new password`}
            compact={keyboardHeight > 0}
            hideTopActions
          />

          {/* Admin Bypass Banner — shown only when bypass is active and keyboard is hidden */}
          {!keyboardHeight && isBypassActive ? (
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
                    styles.bypassBannerTitle,
                    { color: isDark ? "#FACC15" : "#A16207" },
                  ]}
                >
                  ⚡ Verification Bypass Enabled by Admin
                </Text>
                <Text
                  style={[
                    styles.bypassBannerSubtitle,
                    { color: theme.textSecondary },
                  ]}
                >
                  {"Admin OTP Code: "}
                  <Text
                    style={[
                      styles.bypassOtpCode,
                      { color: isDark ? "#FEF08A" : "#854D0E" },
                    ]}
                  >
                    {demoOtp}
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
                  Fill Admin OTP ({demoOtp})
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
              {/* OTP Input */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  OTP Code
                </Text>

                <Controller
                  control={control}
                  name="otp"
                  render={({ field: { value, onChange } }) => {
                    const isError = !!errors.otp;
                    return (
                      <Pressable
                        onPress={() => otpInputRef.current?.focus()}
                        style={[
                          styles.inputContainer,
                          {
                            backgroundColor: isError
                              ? isDark
                                ? "rgba(239, 68, 68, 0.08)"
                                : "rgba(239, 68, 68, 0.04)"
                              : isOtpFocused
                              ? isDark
                                ? "rgba(80, 85, 247, 0.08)"
                                : "rgba(80, 85, 247, 0.04)"
                              : isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                            borderColor: isError
                              ? theme.error
                              : isOtpFocused
                              ? theme.primary
                              : theme.border,
                            borderWidth: isOtpFocused || isError ? 1.8 : 1.2,
                          },
                        ]}
                      >
                        <View style={styles.inputPrefixIcon}>
                          <LockIcon color={isOtpFocused ? theme.primary : theme.textMuted} size={16} />
                        </View>

                        <TextInput
                          ref={otpInputRef}
                          value={value}
                          onChangeText={(text) => {
                            const digitsOnly = text.replace(/\D/g, "");
                            onChange(digitsOnly.slice(0, 6));
                            if (serverError) setServerError("");
                            if (errors.otp) clearErrors("otp");
                          }}
                          onFocus={() => {
                            setIsOtpFocused(true);
                            scrollToField(0);
                          }}
                          onBlur={() => setIsOtpFocused(false)}
                          placeholder="Enter 6-digit OTP"
                          placeholderTextColor={theme.textMuted}
                          keyboardType="number-pad"
                          maxLength={6}
                          returnKeyType="next"
                          blurOnSubmit={false}
                          onSubmitEditing={() => newPasswordInputRef.current?.focus()}
                          autoCapitalize="none"
                          autoCorrect={false}
                          spellCheck={false}
                          style={[styles.inputField, { color: theme.textPrimary }]}
                          editable={!isLoading}
                        />
                      </Pressable>
                    );
                  }}
                />

                {errors.otp ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.otp.message}
                  </Text>
                ) : null}

                {/* Resend OTP Link */}
                <View style={styles.resendRow}>
                  <Text style={[styles.resendText, { color: theme.textSecondary }]}>
                    {"Didn't receive the OTP? "}
                  </Text>
                  {timerSeconds > 0 ? (
                    <Text style={[styles.resendTimerText, { color: theme.textMuted }]}>
                      Resend in {timerSeconds}s
                    </Text>
                  ) : (
                    <Pressable
                      onPress={handleResendOtp}
                      disabled={isResending || isLoading}
                      hitSlop={6}
                    >
                      <Text style={[styles.resendLink, { color: theme.primary }]}>
                        {isResending ? "Resending..." : "Resend OTP"}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {/* New Password Input */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  New Password
                </Text>

                <Controller
                  control={control}
                  name="newPassword"
                  render={({ field: { value, onChange } }) => {
                    const isError = !!errors.newPassword;
                    return (
                      <Pressable
                        onPress={() => newPasswordInputRef.current?.focus()}
                        style={[
                          styles.inputContainer,
                          {
                            backgroundColor: isError
                              ? isDark
                                ? "rgba(239, 68, 68, 0.08)"
                                : "rgba(239, 68, 68, 0.04)"
                              : isNewPasswordFocused
                              ? isDark
                                ? "rgba(80, 85, 247, 0.08)"
                                : "rgba(80, 85, 247, 0.04)"
                              : isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                            borderColor: isError
                              ? theme.error
                              : isNewPasswordFocused
                              ? theme.primary
                              : theme.border,
                            borderWidth: isNewPasswordFocused || isError ? 1.8 : 1.2,
                          },
                        ]}
                      >
                        <View style={styles.inputPrefixIcon}>
                          <LockIcon color={isNewPasswordFocused ? theme.primary : theme.textMuted} size={16} />
                        </View>

                        <TextInput
                          ref={newPasswordInputRef}
                          value={value}
                          onChangeText={(text) => {
                            onChange(text);
                            if (serverError) setServerError("");
                            if (errors.newPassword) clearErrors("newPassword");
                          }}
                          onFocus={() => {
                            setIsNewPasswordFocused(true);
                            scrollToField(120);
                          }}
                          onBlur={() => {
                            setIsNewPasswordFocused(false);
                            onChange(value?.trim() ?? "");
                          }}
                          placeholder="Enter new password"
                          placeholderTextColor={theme.textMuted}
                          secureTextEntry={!showNewPassword}
                          returnKeyType="next"
                          blurOnSubmit={false}
                          onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
                          autoComplete="new-password"
                          textContentType="newPassword"
                          autoCapitalize="none"
                          autoCorrect={false}
                          spellCheck={false}
                          style={[styles.inputField, { color: theme.textPrimary }]}
                          editable={!isLoading}
                        />

                        <Pressable
                          onPress={() => setShowNewPassword((prev) => !prev)}
                          disabled={isLoading}
                          style={styles.eyeButton}
                          hitSlop={8}
                        >
                          {showNewPassword ? (
                            <EyeOffIcon color={theme.textSecondary} size={18} />
                          ) : (
                            <EyeIcon color={theme.textSecondary} size={18} />
                          )}
                        </Pressable>
                      </Pressable>
                    );
                  }}
                />

                {errors.newPassword ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.newPassword.message}
                  </Text>
                ) : null}
              </View>

              {/* Confirm Password Input */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Confirm Password
                </Text>

                <Controller
                  control={control}
                  name="confirmPassword"
                  render={({ field: { value, onChange } }) => {
                    const isError = !!errors.confirmPassword;
                    return (
                      <Pressable
                        onPress={() => confirmPasswordInputRef.current?.focus()}
                        style={[
                          styles.inputContainer,
                          {
                            backgroundColor: isError
                              ? isDark
                                ? "rgba(239, 68, 68, 0.08)"
                                : "rgba(239, 68, 68, 0.04)"
                              : isConfirmPasswordFocused
                              ? isDark
                                ? "rgba(80, 85, 247, 0.08)"
                                : "rgba(80, 85, 247, 0.04)"
                              : isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                            borderColor: isError
                              ? theme.error
                              : isConfirmPasswordFocused
                              ? theme.primary
                              : theme.border,
                            borderWidth: isConfirmPasswordFocused || isError ? 1.8 : 1.2,
                          },
                        ]}
                      >
                        <View style={styles.inputPrefixIcon}>
                          <LockIcon color={isConfirmPasswordFocused ? theme.primary : theme.textMuted} size={16} />
                        </View>

                        <TextInput
                          ref={confirmPasswordInputRef}
                          value={value}
                          onChangeText={(text) => {
                            onChange(text);
                            if (serverError) setServerError("");
                            if (errors.confirmPassword) clearErrors("confirmPassword");
                          }}
                          onFocus={() => {
                            setIsConfirmPasswordFocused(true);
                            scrollToField(240);
                          }}
                          onBlur={() => {
                            setIsConfirmPasswordFocused(false);
                            onChange(value?.trim() ?? "");
                          }}
                          placeholder="Confirm new password"
                          placeholderTextColor={theme.textMuted}
                          secureTextEntry={!showConfirmPassword}
                          returnKeyType="done"
                          onSubmitEditing={(e: any) => {
                            e?.preventDefault?.();
                            handleSubmit(handleResetPassword)(e);
                          }}
                          autoComplete="new-password"
                          textContentType="newPassword"
                          autoCapitalize="none"
                          autoCorrect={false}
                          spellCheck={false}
                          style={[styles.inputField, { color: theme.textPrimary }]}
                          editable={!isLoading}
                        />

                        <Pressable
                          onPress={() => setShowConfirmPassword((prev) => !prev)}
                          disabled={isLoading}
                          style={styles.eyeButton}
                          hitSlop={8}
                        >
                          {showConfirmPassword ? (
                            <EyeOffIcon color={theme.textSecondary} size={18} />
                          ) : (
                            <EyeIcon color={theme.textSecondary} size={18} />
                          )}
                        </Pressable>
                      </Pressable>
                    );
                  }}
                />

                {errors.confirmPassword ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.confirmPassword.message}
                  </Text>
                ) : null}
              </View>

              {/* Success Banner */}
              {serverSuccess ? (
                <View
                  style={[
                    styles.successContainer,
                    {
                      backgroundColor: isDark
                        ? "rgba(16, 185, 129, 0.12)"
                        : "rgba(16, 185, 129, 0.08)",
                      borderColor: theme.tertiary,
                    },
                  ]}
                >
                  <CheckCircleFilledIcon color={theme.tertiary} size={16} />
                  <Text style={[styles.successText, { color: theme.tertiary }]}>
                    {serverSuccess}
                  </Text>
                </View>
              ) : null}

              {/* Error Banner */}
              {serverError ? (
                <View
                  style={[
                    styles.errorContainer,
                    {
                      backgroundColor: isDark
                        ? "rgba(239, 68, 68, 0.12)"
                        : "#FEF2F2",
                      borderColor: theme.error,
                    },
                  ]}
                >
                  <XCircleIcon color={theme.error} size={16} />
                  <Text style={[styles.errorText, { color: theme.error }]}>
                    {serverError}
                  </Text>
                </View>
              ) : null}

              {/* Submit Button */}
              <Pressable
                onPress={(e: any) => {
                  e?.preventDefault?.();
                  handleSubmit(handleResetPassword)(e);
                }}
                disabled={isLoading}
                style={({ pressed }) => [
                  styles.submitButton,
                  { backgroundColor: theme.primary },
                  pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
                  isLoading && styles.submitButtonDisabled,
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>Reset Password</Text>
                )}
              </Pressable>

              {/* Back to Login Link */}
              <View style={styles.linkContainer}>
                <Pressable
                  onPress={() => router.replace("/login")}
                  disabled={isLoading}
                  hitSlop={6}
                >
                  <Text style={[styles.linkText, { color: theme.primary }]}>
                    Back to Login
                  </Text>
                </Pressable>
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
  field: {
    gap: 5,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.2,
    borderRadius: 14,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  inputPrefixIcon: {
    marginRight: 10,
  },
  inputField: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    paddingVertical: 10,
  },
  eyeButton: {
    padding: 6,
  },
  fieldError: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  resendRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  resendText: {
    fontSize: 12,
    fontWeight: "500",
  },
  resendLink: {
    fontSize: 12,
    fontWeight: "700",
  },
  resendTimerText: {
    fontSize: 12,
    fontWeight: "600",
  },
  successContainer: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  successText: {
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  errorContainer: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  submitButton: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  linkContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  linkText: {
    fontSize: 14,
    fontWeight: "700",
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
  bypassBannerTitle: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  bypassBannerSubtitle: {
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
});
