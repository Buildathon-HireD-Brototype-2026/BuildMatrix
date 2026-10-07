import { useState, useRef, useEffect } from "react";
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
  ArrowLeftIcon,
  ShieldCheckIcon,
} from "../../components/forms/AuthIcons";

export default function SignupDetailsScreen() {
  const { theme, isDark } = useTheme();
  const scrollViewRef = useRef<ScrollView>(null);

  const phone = useSignupStore((state) => state.phone);
  const isPhoneVerified = useSignupStore((state) => state.isPhoneVerified);
  const resetSignup = useSignupStore((state) => state.reset);

  const [serverError, setServerError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Input focus trackers
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
    mode: "onSubmit",
  });

  // Guard: User must have verified phone
  useEffect(() => {
    if (!phone || !isPhoneVerified) {
      router.replace("/signup-phone");
    }
  }, [phone, isPhoneVerified]);

  const handleRegister = async (data: SignupFormData) => {
    setServerError("");

    if (!phone || !isPhoneVerified) {
      setServerError("Phone verification is required. Please start again.");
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

      resetSignup();
      router.replace("/login");
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message =
          error.response?.data?.error?.message ??
          "Unable to create account. Please try again.";
        setServerError(message);
      } else {
        setServerError("Something went wrong. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centerWrapper}>
          {/* Top Bar with Back Button */}
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.replace("/signup-phone")}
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
                Restart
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
                STEP 3 OF 3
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
                { width: "100%", backgroundColor: theme.primary },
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
                <UserIcon color={theme.primary} size={24} />
              </View>

              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Driver Profile
              </Text>

              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Set up your official carrier account details for{" "}
                <Text style={{ fontWeight: "700", color: theme.textPrimary }}>
                  +91 {phone}
                </Text>
              </Text>
            </View>

            {/* Form */}
            <View style={styles.form}>
              {/* Full Name Field */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textPrimary }]}>
                  Full Legal Name
                </Text>

                <Controller
                  control={control}
                  name="name"
                  render={({ field: { value, onChange } }) => (
                    <View
                      style={[
                        styles.inputContainer,
                        {
                          backgroundColor: isDark
                            ? theme.surfaceElevated
                            : theme.surface,
                          borderColor: errors.name
                            ? theme.error
                            : focusedField === "name"
                              ? theme.primary
                              : theme.border,
                        },
                      ]}
                    >
                      <View style={styles.leftIconContainer}>
                        <UserIcon
                          color={
                            focusedField === "name"
                              ? theme.primary
                              : theme.textMuted
                          }
                          size={18}
                        />
                      </View>

                      <TextInput
                        value={value}
                        onChangeText={(val) => {
                          onChange(val);
                          setServerError("");
                        }}
                        onFocus={() => setFocusedField("name")}
                        onBlur={() => setFocusedField(null)}
                        placeholder="e.g. Sidharth T"
                        placeholderTextColor={theme.textMuted}
                        autoCapitalize="words"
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

                {errors.name ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.name.message}
                  </Text>
                ) : null}
              </View>

              {/* Email Address Field */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textPrimary }]}>
                  Email Address
                </Text>

                <Controller
                  control={control}
                  name="email"
                  render={({ field: { value, onChange } }) => (
                    <View
                      style={[
                        styles.inputContainer,
                        {
                          backgroundColor: isDark
                            ? theme.surfaceElevated
                            : theme.surface,
                          borderColor: errors.email
                            ? theme.error
                            : focusedField === "email"
                              ? theme.primary
                              : theme.border,
                        },
                      ]}
                    >
                      <View style={styles.leftIconContainer}>
                        <MailIcon
                          color={
                            focusedField === "email"
                              ? theme.primary
                              : theme.textMuted
                          }
                          size={18}
                        />
                      </View>

                      <TextInput
                        value={value}
                        onChangeText={(val) => {
                          onChange(val);
                          setServerError("");
                        }}
                        onFocus={() => setFocusedField("email")}
                        onBlur={() => setFocusedField(null)}
                        placeholder="driver@example.com"
                        placeholderTextColor={theme.textMuted}
                        keyboardType="email-address"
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

                {errors.email ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.email.message}
                  </Text>
                ) : null}
              </View>

              {/* Password Field */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textPrimary }]}>
                  Password
                </Text>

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
                            : focusedField === "password"
                              ? theme.primary
                              : theme.border,
                        },
                      ]}
                    >
                      <View style={styles.leftIconContainer}>
                        <LockIcon
                          color={
                            focusedField === "password"
                              ? theme.primary
                              : theme.textMuted
                          }
                          size={18}
                        />
                      </View>

                      <TextInput
                        value={value}
                        onChangeText={(val) => {
                          onChange(val);
                          setServerError("");
                        }}
                        onFocus={() => setFocusedField("password")}
                        onBlur={() => setFocusedField(null)}
                        placeholder="Create strong password"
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
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.password.message}
                  </Text>
                ) : null}
              </View>

              {/* Confirm Password Field */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textPrimary }]}>
                  Confirm Password
                </Text>

                <Controller
                  control={control}
                  name="confirmPassword"
                  render={({ field: { value, onChange } }) => (
                    <View
                      style={[
                        styles.inputContainer,
                        {
                          backgroundColor: isDark
                            ? theme.surfaceElevated
                            : theme.surface,
                          borderColor: errors.confirmPassword
                            ? theme.error
                            : focusedField === "confirmPassword"
                              ? theme.primary
                              : theme.border,
                        },
                      ]}
                    >
                      <View style={styles.leftIconContainer}>
                        <LockIcon
                          color={
                            focusedField === "confirmPassword"
                              ? theme.primary
                              : theme.textMuted
                          }
                          size={18}
                        />
                      </View>

                      <TextInput
                        value={value}
                        onChangeText={(val) => {
                          onChange(val);
                          setServerError("");
                        }}
                        onFocus={() => setFocusedField("confirmPassword")}
                        onBlur={() => setFocusedField(null)}
                        placeholder="Re-enter your password"
                        placeholderTextColor={theme.textMuted}
                        secureTextEntry={!showConfirmPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={[
                          styles.inputField,
                          { color: theme.textPrimary },
                        ]}
                        editable={!isLoading}
                      />

                      <Pressable
                        onPress={() =>
                          setShowConfirmPassword((prev) => !prev)
                        }
                        disabled={isLoading}
                        style={styles.eyeButton}
                      >
                        {showConfirmPassword ? (
                          <EyeOffIcon color={theme.textSecondary} size={20} />
                        ) : (
                          <EyeIcon color={theme.textSecondary} size={20} />
                        )}
                      </Pressable>
                    </View>
                  )}
                />

                {errors.confirmPassword ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.confirmPassword.message}
                  </Text>
                ) : null}
              </View>

              {/* Server Error Message */}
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
                  <Text style={[styles.errorText, { color: theme.error }]}>
                    {serverError}
                  </Text>
                </View>
              ) : null}

              {/* Action Button */}
              <Pressable
                onPress={handleSubmit(handleRegister)}
                disabled={isLoading}
                style={({ pressed }) => [
                  styles.actionButton,
                  { backgroundColor: theme.primary },
                  pressed && styles.actionButtonPressed,
                  isLoading && styles.actionButtonDisabled,
                ]}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.actionButtonText}>
                    Complete Registration
                  </Text>
                )}
              </Pressable>
            </View>
          </View>

          {/* Security Footer */}
          <View style={styles.trustFooter}>
            <ShieldCheckIcon color={theme.textMuted} size={15} />
            <Text style={[styles.trustText, { color: theme.textMuted }]}>
              Official Carrier Platform • HireD TMS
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
    gap: 16,
  },

  field: {
    gap: 6,
  },

  label: {
    fontSize: 14,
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

  leftIconContainer: {
    paddingLeft: 14,
    paddingRight: 6,
    alignItems: "center",
    justifyContent: "center",
  },

  inputField: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 10,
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

  actionButton: {
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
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