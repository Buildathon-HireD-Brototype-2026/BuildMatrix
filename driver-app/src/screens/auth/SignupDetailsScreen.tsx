import { useState, useRef, useEffect } from "react";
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
} from "../../components/forms/AuthIcons";

export default function SignupDetailsScreen() {
  const { theme, isDark } = useTheme();
  const scrollViewRef = useRef<ScrollView>(null);

  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const confirmPasswordInputRef = useRef<TextInput>(null);

  const phone = useSignupStore((state) => state.phone);
  const isPhoneVerified = useSignupStore((state) => state.isPhoneVerified);
  const resetSignup = useSignupStore((state) => state.reset);

  const [serverError, setServerError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    clearErrors,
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

  useEffect(() => {
    if (!phone || !isPhoneVerified) {
      router.replace("/signup-phone");
    }
  }, [phone, isPhoneVerified]);

  const handleRegister = async (data: SignupFormData) => {
    if (serverError) setServerError("");

    if (!phone || !isPhoneVerified) {
      setServerError("Phone verification required.");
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
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
    >
      <ScrollView
        ref={scrollViewRef}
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
            onPress={() => router.replace("/signup-phone")}
            disabled={isLoading}
            style={styles.backButton}
            hitSlop={8}
          >
            <ArrowLeftIcon color={theme.textPrimary} size={18} />
            <Text style={[styles.backText, { color: theme.textPrimary }]}>
              Start Over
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
                Driver Details
              </Text>
            </View>

            {/* Form */}
            <View style={styles.form}>
              {/* Name */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Full Name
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
                          size={17}
                        />
                      </View>

                      <TextInput
                        value={value}
                        onChangeText={(val) => {
                          onChange(val);
                          if (serverError) setServerError("");
                          if (errors.name) clearErrors("name");
                        }}
                        onFocus={() => setFocusedField("name")}
                        onBlur={() => setFocusedField(null)}
                        placeholder="Enter full name"
                        placeholderTextColor={theme.textMuted}
                        autoCapitalize="words"
                        autoCorrect={false}
                        returnKeyType="next"
                        blurOnSubmit={false}
                        onSubmitEditing={() => emailInputRef.current?.focus()}
                        style={[styles.inputField, { color: theme.textPrimary }]}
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

              {/* Email */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Email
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
                          size={17}
                        />
                      </View>

                      <TextInput
                        ref={emailInputRef}
                        value={value}
                        onChangeText={(val) => {
                          onChange(val);
                          if (serverError) setServerError("");
                          if (errors.email) clearErrors("email");
                        }}
                        onFocus={() => setFocusedField("email")}
                        onBlur={() => setFocusedField(null)}
                        placeholder="Enter email address"
                        placeholderTextColor={theme.textMuted}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        spellCheck={false}
                        returnKeyType="next"
                        blurOnSubmit={false}
                        onSubmitEditing={() => passwordInputRef.current?.focus()}
                        style={[styles.inputField, { color: theme.textPrimary }]}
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

              {/* Password */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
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
                          size={17}
                        />
                      </View>

                      <TextInput
                        ref={passwordInputRef}
                        value={value}
                        onChangeText={(val) => {
                          onChange(val);
                          if (serverError) setServerError("");
                          if (errors.password) clearErrors("password");
                        }}
                        onFocus={() => setFocusedField("password")}
                        onBlur={() => setFocusedField(null)}
                        placeholder="Create password"
                        placeholderTextColor={theme.textMuted}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                        spellCheck={false}
                        returnKeyType="next"
                        blurOnSubmit={false}
                        onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
                        style={[styles.inputField, { color: theme.textPrimary }]}
                        editable={!isLoading}
                      />

                      <Pressable
                        onPress={() => setShowPassword((prev) => !prev)}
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
                    </View>
                  )}
                />

                {errors.password ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.password.message}
                  </Text>
                ) : null}
              </View>

              {/* Confirm Password */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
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
                          size={17}
                        />
                      </View>

                      <TextInput
                        ref={confirmPasswordInputRef}
                        value={value}
                        onChangeText={(val) => {
                          onChange(val);
                          if (serverError) setServerError("");
                          if (errors.confirmPassword) clearErrors("confirmPassword");
                        }}
                        onFocus={() => setFocusedField("confirmPassword")}
                        onBlur={() => setFocusedField(null)}
                        placeholder="Re-enter password"
                        placeholderTextColor={theme.textMuted}
                        secureTextEntry={!showConfirmPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                        spellCheck={false}
                        returnKeyType="done"
                        onSubmitEditing={handleSubmit(handleRegister)}
                        style={[styles.inputField, { color: theme.textPrimary }]}
                        editable={!isLoading}
                      />

                      <Pressable
                        onPress={() =>
                          setShowConfirmPassword((prev) => !prev)
                        }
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
                  <Text style={styles.actionButtonText}>Create Account</Text>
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
  },

  form: {
    gap: 14,
  },

  field: {
    gap: 6,
  },

  label: {
    fontSize: 13,
    fontWeight: "600",
  },

  inputContainer: {
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },

  leftIconContainer: {
    paddingLeft: 12,
    paddingRight: 4,
    alignItems: "center",
    justifyContent: "center",
  },

  inputField: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 10,
    fontSize: 15,
  },

  eyeButton: {
    height: "100%",
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  fieldError: {
    fontSize: 12,
    marginTop: 2,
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