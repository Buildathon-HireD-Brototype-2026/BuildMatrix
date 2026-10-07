import { useState, useRef, useCallback } from "react";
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
} from "../../components/forms/AuthIcons";

export default function LoginScreen() {
  const { theme, isDark } = useTheme();
  const login = useAuthStore((state) => state.login);
  const isLoading = useAuthStore((state) => state.isLoading);

  const passwordInputRef = useRef<TextInput>(null);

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
    if (serverError) setServerError("");

    try {
      console.log(`📱 [LoginScreen] Submitting login request for phone: "${data.phone.trim()}"`);
      await login({
        phone: data.phone.trim(),
        password: data.password,
      });

      router.replace("/(main)/home");
    } catch (error: any) {
      console.error("❌ [LoginScreen] Login error:", error);
      if (axios.isAxiosError(error)) {
        const serverMsg =
          error.response?.data?.message ||
          error.response?.data?.error?.message;

        if (serverMsg) {
          setServerError(serverMsg);
        } else if (error.code === "ECONNABORTED" || error.message?.includes("timeout")) {
          setServerError("Request timed out. Please check that backend server is reachable.");
        } else if (error.code === "ERR_NETWORK" || !error.response) {
          setServerError("Unable to reach backend server. Please verify mobile device and computer are on the same Wi-Fi network.");
        } else {
          setServerError("Unable to login. Please check your credentials.");
        }
      } else {
        setServerError("Something went wrong. Please try again.");
      }
    }
  };

  const toggleShowPassword = useCallback(() => {
    setShowPassword((prev) => !prev);
  }, []);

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

          {/* Clean Card Container */}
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
                Sign In
              </Text>
            </View>

            {/* Form */}
            <View style={styles.form}>
              {/* Phone Number */}
              <View style={styles.field}>
                <Text
                  style={[
                    styles.label,
                    { color: theme.textSecondary },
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
                      <View
                        style={[
                          styles.countryPill,
                          { borderRightColor: theme.border },
                        ]}
                      >
                        <PhoneIcon color={theme.textMuted} size={16} />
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
                          if (serverError) setServerError("");
                          if (errors.phone) clearErrors("phone");
                        }}
                        onFocus={() => setIsPhoneFocused(true)}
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
                    </View>
                  )}
                />

                {errors.phone ? (
                  <Text style={[styles.fieldError, { color: theme.error }]}>
                    {errors.phone.message}
                  </Text>
                ) : null}
              </View>

              {/* Password */}
              <View style={styles.field}>
                <Text
                  style={[
                    styles.label,
                    { color: theme.textSecondary },
                  ]}
                >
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
                        ref={passwordInputRef}
                        value={value}
                        onChangeText={(text) => {
                          onChange(text);
                          if (serverError) setServerError("");
                          if (errors.password) clearErrors("password");
                        }}
                        onFocus={() => setIsPasswordFocused(true)}
                        onBlur={() => setIsPasswordFocused(false)}
                        placeholder="Enter password"
                        placeholderTextColor={theme.textMuted}
                        secureTextEntry={!showPassword}
                        returnKeyType="done"
                        onSubmitEditing={handleSubmit(handleLogin)}
                        autoComplete="current-password"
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
                          <EyeOffIcon color={theme.textSecondary} size={19} />
                        ) : (
                          <EyeIcon color={theme.textSecondary} size={19} />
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
                  <Text style={[styles.errorText, { color: theme.error }]}>
                    {serverError}
                  </Text>
                </View>
              ) : null}

              {/* Sign In Button */}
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
                  Don't have an account?
                </Text>

                <Pressable
                  onPress={() => router.push("/signup-phone")}
                  disabled={isLoading}
                  style={styles.createAccountPressable}
                  hitSlop={6}
                >
                  <Text
                    style={[
                      styles.signupLink,
                      { color: theme.primary },
                    ]}
                  >
                    Sign up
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
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 32,
  },

  centerWrapper: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },

  brandSection: {
    alignItems: "center",
    marginBottom: 22,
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
    gap: 16,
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

  countryPill: {
    flexDirection: "row",
    alignItems: "center",
    height: "100%",
    paddingHorizontal: 12,
    gap: 6,
    borderRightWidth: 1,
  },

  countryCode: {
    fontSize: 14,
    fontWeight: "600",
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
    paddingHorizontal: 12,
    fontSize: 15,
  },

  eyeButton: {
    height: "100%",
    paddingHorizontal: 14,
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

  loginButton: {
    height: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },

  loginButtonPressed: {
    opacity: 0.88,
  },

  loginButtonDisabled: {
    opacity: 0.6,
  },

  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },

  signupText: {
    fontSize: 13,
  },

  createAccountPressable: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },

  signupLink: {
    fontSize: 13,
    fontWeight: "700",
  },
});