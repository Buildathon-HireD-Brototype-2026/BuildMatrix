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

import { COLORS } from "../../constants/colors";
import { useAuthStore } from "../../store/auth.store";
import {
  loginSchema,
  type LoginFormData,
} from "../../validation/login.schema";


export default function LoginScreen() {
  const login = useAuthStore((state) => state.login);
  const isLoading = useAuthStore((state) => state.isLoading);

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");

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
      style={styles.container}
      behavior={
        Platform.OS === "ios" ? "padding" : "height"
      }
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          {/* Brand */}
          <View style={styles.brandContainer}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>H</Text>
            </View>

            <Text style={styles.brandName}>HireD</Text>
          </View>

      
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Driver Login</Text>

            <Text style={styles.subtitle}>
              Sign in to manage your trips and earnings.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            {/* Phone Number */}
            <View style={styles.field}>
              <Text style={styles.label}>Phone Number</Text>

              <Controller
                control={control}
                name="phone"
                render={({
                  field: { value, onChange },
                }) => (
                  <TextInput
                    value={value}
                    onChangeText={(text) => {
                      const digitsOnly =
                        text.replace(/\D/g, "");

                      onChange(digitsOnly.slice(0, 10));
                      setServerError("");
                      clearErrors("phone");
                    }}
                    placeholder="Enter your phone number"
                    placeholderTextColor={
                      COLORS.textMuted
                    }
                    keyboardType="phone-pad"
                    maxLength={10}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.input,
                      errors.phone &&
                        styles.inputError,
                    ]}
                    editable={!isLoading}
                  />
                )}
              />

              {errors.phone ? (
                <Text style={styles.fieldError}>
                  {errors.phone.message}
                </Text>
              ) : null}
            </View>

            {/* Password */}
            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>

              <View
                style={[
                  styles.passwordContainer,
                  errors.password &&
                    styles.inputError,
                ]}
              >
                <Controller
                  control={control}
                  name="password"
                  render={({
                    field: { value, onChange },
                  }) => (
                    <TextInput
                      value={value}
                      onChangeText={(text) => {
                        onChange(text);
                        setServerError("");
                        clearErrors("password");
                      }}
                      placeholder="Enter your password"
                      placeholderTextColor={
                        COLORS.textMuted
                      }
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.passwordInput}
                      editable={!isLoading}
                    />
                  )}
                />

                <Pressable
                  onPress={() =>
                    setShowPassword(
                      (previous) => !previous,
                    )
                  }
                  disabled={isLoading}
                  style={styles.eyeButton}
                >
                  <Text style={styles.eyeText}>
                    {showPassword ? "Hide" : "Show"}
                  </Text>
                </Pressable>
              </View>

              {errors.password ? (
                <Text style={styles.fieldError}>
                  {errors.password.message}
                </Text>
              ) : null}
            </View>

            {/* Server Error */}
            {serverError ? (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>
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
                pressed &&
                  styles.loginButtonPressed,
                isLoading &&
                  styles.loginButtonDisabled,
              ]}
            >
              {isLoading ? (
                <ActivityIndicator
                  size="small"
                  color={COLORS.white}
                />
              ) : (
                <Text style={styles.loginButtonText}>
                  Login
                </Text>
              )}
            </Pressable>

            {/* Signup */}
            <View style={styles.signupContainer}>
              <Text style={styles.signupText}>
                Don't have an account?
              </Text>

              <Pressable
                onPress={() =>
                  router.push("/signup-phone")
                }
                disabled={isLoading}
              >
                <Text style={styles.signupLink}>
                  Create account
                </Text>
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
    backgroundColor: COLORS.background,
  },

  scrollContent: {
    flexGrow: 1,
  },

  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 40,
    flexGrow: 1,
  },

  brandContainer: {
    alignItems: "center",
    marginBottom: 40,
  },

  logo: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    marginBottom: 12,
  },

  logoText: {
    color: COLORS.white,
    fontSize: 28,
    fontWeight: "800",
  },

  brandName: {
    color: COLORS.primary,
    fontSize: 30,
    fontWeight: "800",
  },

  header: {
    marginBottom: 28,
  },

  title: {
    color: COLORS.textPrimary,
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 8,
  },

  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },

  form: {
    gap: 20,
  },

  field: {
    gap: 8,
  },

  label: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: "600",
  },

  input: {
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    color: COLORS.textPrimary,
    fontSize: 16,
  },

  inputError: {
    borderColor: COLORS.error,
  },

  fieldError: {
    color: COLORS.error,
    fontSize: 13,
    marginTop: 2,
  },

  passwordContainer: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },

  passwordInput: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 16,
    color: COLORS.textPrimary,
    fontSize: 16,
  },

  eyeButton: {
    height: "100%",
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  eyeText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },

  errorContainer: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: COLORS.errorLight,
  },

  errorText: {
    color: COLORS.error,
    fontSize: 14,
    lineHeight: 20,
  },

  loginButton: {
    height: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    marginTop: 4,
  },

  loginButtonPressed: {
    opacity: 0.85,
  },

  loginButtonDisabled: {
    opacity: 0.6,
  },

  loginButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "700",
  },

  signupContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },

  signupText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },

  signupLink: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },
});