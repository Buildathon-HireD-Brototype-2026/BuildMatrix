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
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { router } from "expo-router";
import axios from "axios";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useTheme } from "../../context/ThemeContext";
import { registerDriver } from "../../services/signup.service";
import { useSignupStore } from "../../store/signup.store";
import {
  signupSchema,
  type SignupFormData,
} from "../../validation/signup.schema";
import {
  UserIcon,
  MailIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  CheckCircleFilledIcon,
  SparklesIcon,
} from "../../components/forms/AuthIcons";
import { AuthHeader } from "../../components/forms/AuthHeader";

export default function SignupDetailsScreen() {
  const { theme, isDark } = useTheme();
  const phone = useSignupStore((state) => state.phone);
  const isPhoneVerified = useSignupStore((state) => state.isPhoneVerified);
  const reset = useSignupStore((state) => state.reset);

  const nameInputRef = useRef<TextInput>(null);
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const confirmPasswordInputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isNameFocused, setIsNameFocused] = useState(false);
  const [isEmailFocused, setIsEmailFocused] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [isConfirmPasswordFocused, setIsConfirmPasswordFocused] = useState(false);

  // Require phone verification before accessing this step
  useEffect(() => {
    if (!phone || !isPhoneVerified) {
      router.replace("/signup-phone");
    }
  }, [phone, isPhoneVerified]);

  const {
    control,
    handleSubmit,
    clearErrors,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
    mode: "onChange",
  });

  const emailValue = watch("email");
  const passwordValue = watch("password");
  const confirmPasswordValue = watch("confirmPassword");

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue || "");
  const isPasswordMatch =
    passwordValue &&
    confirmPasswordValue &&
    passwordValue === confirmPasswordValue;

  // Password strength calculation
  const getPasswordStrength = (pwd: string): { score: number; color: string } => {
    if (!pwd) return { score: 0, color: theme.border };
    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (pwd.length >= 10) score += 1;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
    if (/\d/.test(pwd) || /[^A-Za-z0-9]/.test(pwd)) score += 1;

    switch (score) {
      case 1:
        return { score: 1, color: theme.error };
      case 2:
        return { score: 2, color: theme.warning };
      case 3:
        return { score: 3, color: theme.secondary };
      case 4:
        return { score: 4, color: theme.tertiary };
      default:
        return { score: 1, color: theme.error };
    }
  };

  const pwdStrength = getPasswordStrength(passwordValue || "");

  const handleRegister = async (data: SignupFormData) => {
    Keyboard.dismiss();
    if (serverError) setServerError("");

    if (!phone) {
      setServerError("Phone number missing. Please restart signup.");
      return;
    }

    try {
      setIsLoading(true);

      await registerDriver({
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        phone,
        password: data.password,
      });

      reset();
      router.replace("/login");
    } catch (error: any) {
      if (axios.isAxiosError(error)) {
        const message =
          error.response?.data?.message ||
          error.response?.data?.error?.message ||
          "Unable to create account. Please try again.";
        setServerError(message);
      } else {
        setServerError("Something went wrong. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickDemoFill = () => {
    setValue("name", "Rafi Ahmed", { shouldValidate: true });
    setValue("email", "rafi.driver@hired.com", { shouldValidate: true });
    setValue("password", "Password@123", { shouldValidate: true });
    setValue("confirmPassword", "Password@123", { shouldValidate: true });
    if (serverError) setServerError("");
  };

  const toggleShowPassword = useCallback(() => {
    setShowPassword((prev) => !prev);
  }, []);

  const toggleShowConfirmPassword = useCallback(() => {
    setShowConfirmPassword((prev) => !prev);
  }, []);

  const formattedPhone = phone
    ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`
    : "";

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 16 : 0}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets={true}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          bounces={Platform.OS === "ios"}
          overScrollMode="never"
        >
          <View style={styles.centerWrapper}>
          {/* Header */}
          <AuthHeader
            title="Your Details"
            subtitle="Complete your driver profile"
            stepNumber={3}
            totalSteps={3}
            onBack={() => router.replace("/signup-phone")}
          />

          {/* Quick Demo Fill (Compact) */}
          <Pressable
            onPress={handleQuickDemoFill}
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
              Demo Fill Profile
            </Text>
          </Pressable>

          {/* Verified Phone Chip */}
          {formattedPhone ? (
            <View
              style={[
                styles.verifiedPhoneChip,
                {
                  backgroundColor: isDark
                    ? "rgba(5, 150, 105, 0.12)"
                    : theme.tertiaryContainer,
                  borderColor: theme.tertiary,
                },
              ]}
            >
              <CheckCircleFilledIcon color={theme.tertiary} size={14} />
              <Text style={[styles.verifiedPhoneText, { color: theme.tertiary }]}>
                Verified: {formattedPhone}
              </Text>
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
              {/* Full Name */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Full Name
                </Text>

                <Controller
                  control={control}
                  name="name"
                  render={({ field: { value, onChange } }) => {
                    const isError = !!errors.name;
                    return (
                      <Pressable
                        onPress={() => nameInputRef.current?.focus()}
                        style={[
                          styles.inputContainer,
                          {
                            backgroundColor: isError
                              ? isDark
                                ? "rgba(239, 68, 68, 0.08)"
                                : "rgba(239, 68, 68, 0.04)"
                              : isNameFocused
                              ? isDark
                                ? "rgba(80, 85, 247, 0.08)"
                                : "rgba(80, 85, 247, 0.04)"
                              : isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                            borderColor: isError
                              ? theme.error
                              : isNameFocused
                              ? theme.primary
                              : theme.border,
                            borderWidth: isNameFocused || isError ? 1.8 : 1.2,
                          },
                        ]}
                      >
                        <View style={styles.inputPrefixIcon}>
                          <UserIcon color={isNameFocused ? theme.primary : theme.textMuted} size={16} />
                        </View>

                        <TextInput
                          ref={nameInputRef}
                          value={value}
                          onChangeText={(text) => {
                            onChange(text);
                            if (serverError) setServerError("");
                            if (errors.name) clearErrors("name");
                          }}
                          onFocus={() => setIsNameFocused(true)}
                          onBlur={() => setIsNameFocused(false)}
                          placeholder="e.g. Rafi Ahmed"
                          placeholderTextColor={theme.textMuted}
                          returnKeyType="next"
                          blurOnSubmit={false}
                          onSubmitEditing={() => emailInputRef.current?.focus()}
                          autoComplete="name"
                          textContentType="name"
                          autoCapitalize="words"
                          autoCorrect={false}
                          spellCheck={false}
                          style={[
                            styles.inputField,
                            { color: theme.textPrimary },
                          ]}
                          editable={!isLoading}
                        />
                      </Pressable>
                    );
                  }}
                />

                {errors.name ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.name.message}
                  </Text>
                ) : null}
              </View>

              {/* Email Address */}
              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Email Address
                  </Text>
                  {isEmailValid ? (
                    <CheckCircleFilledIcon color={theme.tertiary} size={14} />
                  ) : null}
                </View>

                <Controller
                  control={control}
                  name="email"
                  render={({ field: { value, onChange } }) => {
                    const isError = !!errors.email;
                    return (
                      <Pressable
                        onPress={() => emailInputRef.current?.focus()}
                        style={[
                          styles.inputContainer,
                          {
                            backgroundColor: isError
                              ? isDark
                                ? "rgba(239, 68, 68, 0.08)"
                                : "rgba(239, 68, 68, 0.04)"
                              : isEmailFocused
                              ? isDark
                                ? "rgba(80, 85, 247, 0.08)"
                                : "rgba(80, 85, 247, 0.04)"
                              : isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                            borderColor: isError
                              ? theme.error
                              : isEmailFocused
                              ? theme.primary
                              : theme.border,
                            borderWidth: isEmailFocused || isError ? 1.8 : 1.2,
                          },
                        ]}
                      >
                        <View style={styles.inputPrefixIcon}>
                          <MailIcon color={isEmailFocused ? theme.primary : theme.textMuted} size={16} />
                        </View>

                        <TextInput
                          ref={emailInputRef}
                          value={value}
                          onChangeText={(text) => {
                            onChange(text);
                            if (serverError) setServerError("");
                            if (errors.email) clearErrors("email");
                          }}
                          onFocus={() => setIsEmailFocused(true)}
                          onBlur={() => setIsEmailFocused(false)}
                          placeholder="e.g. driver@hired.com"
                          placeholderTextColor={theme.textMuted}
                          keyboardType="email-address"
                          returnKeyType="next"
                          blurOnSubmit={false}
                          onSubmitEditing={() => passwordInputRef.current?.focus()}
                          autoComplete="email"
                          textContentType="emailAddress"
                          autoCapitalize="none"
                          autoCorrect={false}
                          spellCheck={false}
                          style={[
                            styles.inputField,
                            { color: theme.textPrimary },
                          ]}
                          editable={!isLoading}
                        />
                      </Pressable>
                    );
                  }}
                />

                {errors.email ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.email.message}
                  </Text>
                ) : null}
              </View>

              {/* Password */}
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
                            onChange(text);
                            if (serverError) setServerError("");
                            if (errors.password) clearErrors("password");
                          }}
                          onFocus={() => {
                            setIsPasswordFocused(true);
                            setTimeout(() => {
                              scrollViewRef.current?.scrollTo({ y: 150, animated: true });
                            }, 100);
                          }}
                          onBlur={() => setIsPasswordFocused(false)}
                          placeholder="At least 8 characters"
                          placeholderTextColor={theme.textMuted}
                          secureTextEntry={!showPassword}
                          returnKeyType="next"
                          blurOnSubmit={false}
                          onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
                          autoComplete="new-password"
                          textContentType="newPassword"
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

                {/* Compact Strength Line */}
                {passwordValue && passwordValue.length > 0 ? (
                  <View style={styles.strengthBarRow}>
                    {[1, 2, 3, 4].map((seg) => (
                      <View
                        key={seg}
                        style={[
                          styles.strengthSegment,
                          {
                            backgroundColor:
                              seg <= pwdStrength.score
                                ? pwdStrength.color
                                : isDark
                                ? "rgba(255, 255, 255, 0.1)"
                                : theme.border,
                          },
                        ]}
                      />
                    ))}
                  </View>
                ) : null}

                {errors.password ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.password.message}
                  </Text>
                ) : null}
              </View>

              {/* Confirm Password */}
              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Confirm Password
                  </Text>
                  {isPasswordMatch ? (
                    <CheckCircleFilledIcon color={theme.tertiary} size={14} />
                  ) : null}
                </View>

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
                            setTimeout(() => {
                              scrollViewRef.current?.scrollToEnd({ animated: true });
                            }, 100);
                          }}
                          onBlur={() => setIsConfirmPasswordFocused(false)}
                          placeholder="Re-enter password"
                          placeholderTextColor={theme.textMuted}
                          secureTextEntry={!showConfirmPassword}
                          returnKeyType="done"
                          onSubmitEditing={handleSubmit(handleRegister)}
                          autoComplete="new-password"
                          textContentType="newPassword"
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
                          onPress={toggleShowConfirmPassword}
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

              {/* Server Error */}
              {serverError ? (
                <View
                  style={[
                    styles.errorContainer,
                    {
                      backgroundColor: isDark
                        ? "rgba(255, 180, 171, 0.12)"
                        : theme.errorLight,
                      borderColor: theme.error,
                    },
                  ]}
                >
                  <Text style={[styles.errorText, { color: theme.error }]}>
                    {serverError}
                  </Text>
                </View>
              ) : null}

              {/* Submit Button */}
              <Pressable
                onPress={handleSubmit(handleRegister)}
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
                  <Text style={styles.submitButtonText}>
                    Create Account →
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </TouchableWithoutFeedback>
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
    paddingTop: Platform.OS === "ios" ? 16 : 24,
    paddingBottom: 32,
    justifyContent: "center",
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
    marginBottom: 10,
    alignSelf: "center",
  },
  demoFillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  verifiedPhoneChip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    alignSelf: "center",
  },
  verifiedPhoneText: {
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
  strengthBarRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 4,
  },
  strengthSegment: {
    flex: 1,
    height: 3.5,
    borderRadius: 2,
  },
  fieldError: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  errorContainer: {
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
    opacity: 0.6,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});