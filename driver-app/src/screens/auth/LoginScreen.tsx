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
import { router, useLocalSearchParams } from "expo-router";
import axios from "axios";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useTheme } from "../../context/ThemeContext";
import { useAuthStore } from "../../store/auth.store";
import { useForgotPasswordStore } from "../../store/forgot-password.store";
import { getDriverAuthSettings } from "../../services/signup.service";
import {
  loginSchema,
  type LoginFormData,
} from "../../validation/login.schema";
import {
  PhoneIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  SparklesIcon,
  CheckCircleFilledIcon,
  XCircleIcon,
} from "../../components/forms/AuthIcons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthHeader, AuthTopBar } from "../../components/forms/AuthHeader";

export default function LoginScreen() {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const login = useAuthStore((state) => state.login);
  const isLoading = useAuthStore((state) => state.isLoading);

  const { registered, reset } = useLocalSearchParams<{
    registered?: string;
    reset?: string;
  }>();

  const phoneInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isPhoneFocused, setIsPhoneFocused] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState<number | null>(null);
  const [isBypassMode, setIsBypassMode] = useState(false);

  useEffect(() => {
    let mounted = true;
    getDriverAuthSettings()
      .then((res) => {
        if (mounted && res?.data) {
          // In Strict Mode (otpVerificationEnabled = true), demo fill is hidden (isBypassMode = false)
          setIsBypassMode(res.data.otpVerificationEnabled === false);
        }
      })
      .catch(() => {
        if (mounted) setIsBypassMode(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (cooldownSeconds === null || cooldownSeconds <= 0) {
      if (cooldownSeconds === 0) {
        setCooldownSeconds(null);
        setServerError("");
      }
      return;
    }

    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev !== null && prev > 1 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [cooldownSeconds]);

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
    watch,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      phone: "",
      password: "",
    },
    mode: "onChange",
  });

  const phoneValue = watch("phone");
  const isPhoneValid = /^\d{10}$/.test(phoneValue || "");

  useEffect(() => {
    if (registered === "true") {
      setSuccessMessage("Account created successfully! Please enter your phone number and password to sign in.");
    }
    if (reset === "true") {
      setSuccessMessage("Password reset successfully! Please log in with your new password.");
    }
  }, [registered, reset]);

  const handleLogin = async (data: LoginFormData) => {
    Keyboard.dismiss();
    if (serverError) setServerError("");
    if (successMessage) setSuccessMessage("");

    try {
      console.log(`📱 [LoginScreen] Submitting login request for phone: "${data.phone.trim()}"`);
      await login({
        phone: data.phone.trim(),
        password: data.password.trim(),
      });

      router.replace("/(main)/home");
    } catch (error: any) {
      console.error("❌ [LoginScreen] Login error:", error);
      const resData = error?.response?.data;
      let rawMsg =
        resData?.message ||
        resData?.error?.message ||
        (typeof resData?.error === "string" ? resData.error : null);

      if (Array.isArray(rawMsg)) {
        rawMsg = rawMsg.join(". ");
      }

      if (rawMsg && typeof rawMsg === "string") {
        setServerError(rawMsg);
      } else if (error?.code === "ECONNABORTED" || error?.message?.includes("timeout")) {
        setServerError("Request timed out. Please verify server is running.");
      } else if (error?.code === "ERR_NETWORK" || !error?.response) {
        setServerError("Unable to connect to server. Please check your network.");
      } else {
        setServerError("Invalid phone number or password. Please try again.");
      }
    }
  };

  const handleQuickFillDemo = () => {
    setValue("phone", "9888877777", { shouldValidate: true });
    setValue("password", "Password123", { shouldValidate: true });
    if (serverError) setServerError("");
    if (successMessage) setSuccessMessage("");
  };

  const toggleShowPassword = useCallback(() => {
    setShowPassword((prev) => !prev);
  }, []);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 16 : 0}
    >
      <AuthTopBar />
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
          {/* Simple Clean Header */}
          <AuthHeader
            title="Welcome Back"
            subtitle="Sign in to your account"
            compact={keyboardHeight > 0}
            hideTopActions
          />

            {/* Quick Demo Fill - auto-hidden when keyboard is open or in Strict Mode */}
            {isBypassMode && !keyboardHeight ? (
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
                  Demo Fill (9888877777)
                </Text>
              </Pressable>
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
              {/* Phone Input */}
              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Phone Number
                  </Text>
                  {isPhoneValid ? (
                    <CheckCircleFilledIcon color={theme.tertiary} size={14} />
                  ) : null}
                </View>

                <Controller
                  control={control}
                  name="phone"
                  render={({ field: { value, onChange } }) => {
                    const isError = !!errors.phone;
                    return (
                      <Pressable
                        onPress={() => phoneInputRef.current?.focus()}
                        style={[
                          styles.inputContainer,
                          {
                            backgroundColor: isError
                              ? isDark
                                ? "rgba(239, 68, 68, 0.08)"
                                : "rgba(239, 68, 68, 0.04)"
                              : isPhoneFocused
                              ? isDark
                                ? "rgba(80, 85, 247, 0.08)"
                                : "rgba(80, 85, 247, 0.04)"
                              : isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                            borderColor: isError
                              ? theme.error
                              : isPhoneFocused
                              ? theme.primary
                              : theme.border,
                            borderWidth: isPhoneFocused || isError ? 1.8 : 1.2,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.countryPill,
                            { borderRightColor: isPhoneFocused ? theme.primary : theme.border },
                          ]}
                        >
                          <PhoneIcon color={isPhoneFocused ? theme.primary : theme.textMuted} size={16} />
                          <Text
                            style={[
                              styles.countryCode,
                              { color: theme.textPrimary },
                            ]}
                          >
                            +91
                          </Text>
                        </View>

                        <TextInput
                          ref={phoneInputRef}
                          value={value}
                          onChangeText={(text) => {
                            const digitsOnly = text.replace(/\D/g, "");
                            onChange(digitsOnly.slice(0, 10));
                            if (serverError) setServerError("");
                            if (successMessage) setSuccessMessage("");
                            if (errors.phone) clearErrors("phone");
                          }}
                          onFocus={() => {
                            setIsPhoneFocused(true);
                            scrollToField(0);
                          }}
                          onBlur={() => setIsPhoneFocused(false)}
                          placeholder="Enter phone number"
                          placeholderTextColor={theme.textMuted}
                          keyboardType="phone-pad"
                          maxLength={10}
                          returnKeyType="next"
                          blurOnSubmit={false}
                          onSubmitEditing={() => passwordInputRef.current?.focus()}
                          autoComplete="tel"
                          textContentType="telephoneNumber"
                          autoCapitalize="none"
                          autoCorrect={false}
                          spellCheck={false}
                          style={[
                            styles.inputField,
                            { color: theme.textPrimary },
                          ]}
                          editable={!isLoading}
                        />

                        {value && value.length > 0 && !isLoading ? (
                          <Pressable
                            onPress={() => {
                              onChange("");
                              phoneInputRef.current?.focus();
                            }}
                            hitSlop={8}
                            style={styles.clearBtn}
                          >
                            <XCircleIcon color={theme.textMuted} size={16} />
                          </Pressable>
                        ) : null}
                      </Pressable>
                    );
                  }}
                />

                {errors.phone ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.phone.message}
                  </Text>
                ) : null}
              </View>

              {/* Password Input */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Password
                </Text>

                <Controller
                  control={control}
                  name="password"
                  render={({ field: { value, onChange } }) => {
                    const isError = !!errors.password;
                    return (
                      <Pressable
                        onPress={() => passwordInputRef.current?.focus()}
                        style={[
                          styles.inputContainer,
                          {
                            backgroundColor: isError
                              ? isDark
                                ? "rgba(239, 68, 68, 0.08)"
                                : "rgba(239, 68, 68, 0.04)"
                              : isPasswordFocused
                              ? isDark
                                ? "rgba(80, 85, 247, 0.08)"
                                : "rgba(80, 85, 247, 0.04)"
                              : isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                            borderColor: isError
                              ? theme.error
                              : isPasswordFocused
                              ? theme.primary
                              : theme.border,
                            borderWidth: isPasswordFocused || isError ? 1.8 : 1.2,
                          },
                        ]}
                      >
                        <View style={styles.inputPrefixIcon}>
                          <LockIcon color={isPasswordFocused ? theme.primary : theme.textMuted} size={16} />
                        </View>

                        <TextInput
                          ref={passwordInputRef}
                          value={value}
                          onChangeText={(text) => {
                            onChange(text.trim());
                            if (serverError) setServerError("");
                            if (successMessage) setSuccessMessage("");
                            if (errors.password) clearErrors("password");
                          }}
                          onFocus={() => {
                            setIsPasswordFocused(true);
                            scrollToField(160);
                          }}
                          onBlur={() => {
                            setIsPasswordFocused(false);
                            onChange(value?.trim() ?? "");
                          }}
                          placeholder="Enter password"
                          placeholderTextColor={theme.textMuted}
                          secureTextEntry={!showPassword}
                          returnKeyType="done"
                          onSubmitEditing={(e: any) => {
                            e?.preventDefault?.();
                            handleSubmit(handleLogin)(e);
                          }}
                          autoComplete="password"
                          textContentType="password"
                          autoCapitalize="none"
                          autoCorrect={false}
                          spellCheck={false}
                          style={[
                            styles.inputField,
                            { color: theme.textPrimary },
                          ]}
                          editable={!isLoading}
                        />

                        <Pressable
                          onPress={toggleShowPassword}
                          disabled={isLoading}
                          style={styles.eyeButton}
                          hitSlop={8}
                        >
                          {showPassword ? (
                            <EyeOffIcon color={theme.textSecondary} size={18} />
                          ) : (
                            <EyeIcon color={theme.textSecondary} size={18} />
                          )}
                        </Pressable>
                      </Pressable>
                    );
                  }}
                />

                {errors.password ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.password.message}
                  </Text>
                ) : null}
              </View>

              {/* Forgot Password Link */}
              <View style={styles.forgotPasswordRow}>
                <Pressable
                  onPress={() => {
                    if (phoneValue) {
                      useForgotPasswordStore.getState().setPhone(phoneValue);
                    }
                    router.push("/forgot-password-phone");
                  }}
                  disabled={isLoading}
                  hitSlop={6}
                >
                  <Text
                    style={[styles.forgotPasswordLink, { color: theme.primary }]}
                  >
                    Forgot Password?
                  </Text>
                </Pressable>
              </View>

              {/* Success Banner */}
              {successMessage ? (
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
                    {successMessage}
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
                  handleSubmit(handleLogin)(e);
                }}
                disabled={isLoading}
                style={({ pressed }) => [
                  styles.loginButton,
                  { backgroundColor: theme.primary },
                  pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
                  isLoading && styles.loginButtonDisabled,
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.loginButtonText}>Sign In</Text>
                )}
              </Pressable>

              {/* Signup Link */}
              <View style={styles.signupContainer}>
                <Text
                  style={[
                    styles.signupText,
                    { color: theme.textSecondary },
                  ]}
                >
                  Don't have an account?{" "}
                </Text>
                <Pressable
                  onPress={() => router.push("/signup-phone")}
                  disabled={isLoading}
                  hitSlop={6}
                >
                  <Text
                    style={[
                      styles.signupLink,
                      { color: theme.primary },
                    ]}
                  >
                    Sign Up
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
  demoFillBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 14,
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
  field: {
    gap: 5,
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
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
  countryPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingRight: 10,
    marginRight: 10,
    borderRightWidth: 1,
  },
  countryCode: {
    fontSize: 15,
    fontWeight: "700",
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
  clearBtn: {
    padding: 6,
  },
  eyeButton: {
    padding: 6,
  },
  fieldError: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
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
  loginButton: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  forgotPasswordRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: -4,
    marginBottom: -2,
  },
  forgotPasswordLink: {
    fontSize: 13,
    fontWeight: "700",
  },
  signupContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  signupText: {
    fontSize: 14,
    fontWeight: "500",
  },
  signupLink: {
    fontSize: 14,
    fontWeight: "700",
  },
});