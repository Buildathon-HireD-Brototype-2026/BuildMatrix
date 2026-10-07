import { useState } from "react";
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
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useTheme } from "../../context/ThemeContext";
import { useAuthStore } from "../../store/auth.store";
import {
  loginSchema,
  type LoginFormData,
} from "../../validation/login.schema";
import {
  PhoneIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  ShieldCheckIcon,
} from "../../components/forms/AuthIcons";

export default function LoginScreen() {
  const { theme, isDark } = useTheme();
  const login = useAuthStore((state) => state.login);
  const isLoading = useAuthStore((state) => state.isLoading);

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const [isPhoneFocused, setIsPhoneFocused] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);

  const {
    control,
    handleSubmit,
    clearErrors,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      phone: "",
      password: "",
    },
    mode: "onSubmit",
  });

  const handleLogin = async (data: LoginFormData) => {
    setServerError("");

    try {
      await login({
        phone: data.phone.trim(),
        password: data.password,
      });

      router.replace("/(main)/home");
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message =
          error.response?.data?.error?.message ??
          "Unable to login. Please check your credentials.";

        setServerError(message);
      } else {
        setServerError(
          "Something went wrong. Please try again.",
        );
      }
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
          {/* Header Brand Section */}
          <View style={styles.brandSection}>
            <View
              style={[
                styles.logoCard,
                {
                  backgroundColor: theme.primary,
                  shadowColor: theme.primary,
                },
              ]}
            >
              <Text style={styles.logoText}>H</Text>
            </View>

            <Text style={[styles.brandTitle, { color: theme.primary }]}>
              HireD
            </Text>

            <View
              style={[
                styles.badgePill,
                {
                  backgroundColor: theme.primaryLight,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  { color: theme.primary },
                ]}
              >
                DRIVER FLEET PORTAL
              </Text>
            </View>
          </View>

          {/* Elevated Surface Card Container */}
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
            {/* Card Header */}
            <View style={styles.cardHeader}>
              <Text
                style={[
                  styles.title,
                  { color: theme.textPrimary },
                ]}
              >
                Driver Sign In
              </Text>

              <Text
                style={[
                  styles.subtitle,
                  { color: theme.textSecondary },
                ]}
              >
                Sign in to manage your active trips, dispatch logs and instant earnings.
              </Text>
            </View>

            {/* Form */}
            <View style={styles.form}>
              {/* Phone Number Field */}
              <View style={styles.field}>
                <Text
                  style={[
                    styles.label,
                    { color: theme.textPrimary },
                  ]}
                >
                  Phone Number
                </Text>

                <Controller
                  control={control}
                  name="phone"
                  render={({ field: { value, onChange } }) => (
                    <View
                      style={[
                        styles.inputContainer,
                        {
                          backgroundColor: isDark
                            ? theme.surfaceElevated
                            : theme.surface,
                          borderColor: errors.phone
                            ? theme.error
                            : isPhoneFocused
                              ? theme.primary
                              : theme.border,
                        },
                      ]}
                    >
                      {/* Left Country Code Badge */}
                      <View
                        style={[
                          styles.countryPill,
                          {
                            backgroundColor: theme.surfaceVariant,
                            borderRightColor: theme.border,
                          },
                        ]}
                      >
                        <PhoneIcon color={theme.primary} size={16} />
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
                        value={value}
                        onChangeText={(text) => {
                          const digitsOnly = text.replace(/\D/g, "");
                          onChange(digitsOnly.slice(0, 10));
                          setServerError("");
                          clearErrors("phone");
                        }}
                        onFocus={() => setIsPhoneFocused(true)}
                        onBlur={() => setIsPhoneFocused(false)}
                        placeholder="Enter 10-digit number"
                        placeholderTextColor={theme.textMuted}
                        keyboardType="phone-pad"
                        maxLength={10}
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={[
                          styles.inputField,
                          { color: theme.textPrimary },
                        ]}
                        editable={!isLoading}
                      />
                    </View>
                  )}
                />

                {errors.phone ? (
                  <Text
                    style={[
                      styles.fieldError,
                      { color: theme.error },
                    ]}
                  >
                    {errors.phone.message}
                  </Text>
                ) : null}
              </View>

              {/* Password Field */}
              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Text
                    style={[
                      styles.label,
                      { color: theme.textPrimary },
                    ]}
                  >
                    Password
                  </Text>

                  <Pressable
                    onPress={() => {
                      // Helpful fallback / prompt
                      if (!isLoading) {
                        setServerError(
                          "For password reset, please contact your fleet dispatcher or admin.",
                        );
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.forgotLink,
                        { color: theme.primary },
                      ]}
                    >
                      Need help?
                    </Text>
                  </Pressable>
                </View>

                <Controller
                  control={control}
                  name="password"
                  render={({ field: { value, onChange } }) => (
                    <View
                      style={[
                        styles.inputContainer,
                        {
                          backgroundColor: isDark
                            ? theme.surfaceElevated
                            : theme.surface,
                          borderColor: errors.password
                            ? theme.error
                            : isPasswordFocused
                              ? theme.primary
                              : theme.border,
                        },
                      ]}
                    >
                      <View style={styles.leftIconContainer}>
                        <LockIcon
                          color={isPasswordFocused ? theme.primary : theme.textMuted}
                          size={18}
                        />
                      </View>

                      <TextInput
                        value={value}
                        onChangeText={(text) => {
                          onChange(text);
                          setServerError("");
                          clearErrors("password");
                        }}
                        onFocus={() => setIsPasswordFocused(true)}
                        onBlur={() => setIsPasswordFocused(false)}
                        placeholder="Enter your password"
                        placeholderTextColor={theme.textMuted}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={[
                          styles.inputField,
                          { color: theme.textPrimary },
                        ]}
                        editable={!isLoading}
                      />

                      <Pressable
                        onPress={() => setShowPassword((prev) => !prev)}
                        disabled={isLoading}
                        style={styles.eyeButton}
                        accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? (
                          <EyeOffIcon color={theme.textSecondary} size={20} />
                        ) : (
                          <EyeIcon color={theme.textSecondary} size={20} />
                        )}
                      </Pressable>
                    </View>
                  )}
                />

                {errors.password ? (
                  <Text
                    style={[
                      styles.fieldError,
                      { color: theme.error },
                    ]}
                  >
                    {errors.password.message}
                  </Text>
                ) : null}
              </View>

              {/* Server Error Banner */}
              {serverError ? (
                <View
                  style={[
                    styles.errorContainer,
                    {
                      backgroundColor: theme.errorLight,
                      borderColor: theme.error,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.errorText,
                      { color: theme.error },
                    ]}
                  >
                    {serverError}
                  </Text>
                </View>
              ) : null}

              {/* Login Button */}
              <Pressable
                onPress={handleSubmit(handleLogin)}
                disabled={isLoading}
                style={({ pressed }) => [
                  styles.loginButton,
                  { backgroundColor: theme.primary },
                  pressed && styles.loginButtonPressed,
                  isLoading && styles.loginButtonDisabled,
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.loginButtonText}>Sign In</Text>
                )}
              </Pressable>

              {/* Signup Redirect */}
              <View style={styles.signupContainer}>
                <Text
                  style={[
                    styles.signupText,
                    { color: theme.textSecondary },
                  ]}
                >
                  New to HireD fleet?
                </Text>

                <Pressable
                  onPress={() => router.push("/signup-phone")}
                  disabled={isLoading}
                  style={styles.createAccountPressable}
                >
                  <Text
                    style={[
                      styles.signupLink,
                      { color: theme.primary },
                    ]}
                  >
                    Create account
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Secure Session Trust Footer */}
          <View style={styles.trustFooter}>
            <ShieldCheckIcon color={theme.textMuted} size={15} />
            <Text
              style={[
                styles.trustText,
                { color: theme.textMuted },
              ]}
            >
              256-Bit Encrypted Session • HireD TMS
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

  brandSection: {
    alignItems: "center",
    marginBottom: 24,
  },

  logoCard: {
    width: 62,
    height: 62,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },

  logoText: {
    color: "#FFFFFF",
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  brandTitle: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 6,
  },

  badgePill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 2,
  },

  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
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

  title: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.3,
    marginBottom: 6,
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

  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
  },

  forgotLink: {
    fontSize: 13,
    fontWeight: "600",
  },

  inputContainer: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1.5,
    overflow: "hidden",
  },

  countryPill: {
    flexDirection: "row",
    alignItems: "center",
    height: "100%",
    paddingHorizontal: 12,
    gap: 6,
    borderRightWidth: 1,
  },

  countryCode: {
    fontSize: 15,
    fontWeight: "700",
  },

  leftIconContainer: {
    paddingLeft: 14,
    paddingRight: 6,
    alignItems: "center",
    justifyContent: "center",
  },

  inputField: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: "500",
  },

  eyeButton: {
    height: "100%",
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  fieldError: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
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

  loginButton: {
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

  loginButtonPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },

  loginButtonDisabled: {
    opacity: 0.6,
  },

  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.2,
  },

  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },

  signupText: {
    fontSize: 14,
  },

  createAccountPressable: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },

  signupLink: {
    fontSize: 14,
    fontWeight: "700",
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