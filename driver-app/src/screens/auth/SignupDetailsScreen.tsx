import {
  useEffect,
  useRef,
  useState,
} from "react";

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

import {
  Controller,
  useForm,
} from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";

import { COLORS } from "../../constants/colors";
import { registerDriver } from "../../services/signup.service";
import { useSignupStore } from "../../store/signup.store";
import {
  signupSchema,
  type SignupFormData,
} from "../../validation/signup.schema";

export default function SignupDetailsScreen() {
  const scrollViewRef =
    useRef<ScrollView>(null);

  const phone = useSignupStore(
    (state) => state.phone,
  );

  const isPhoneVerified = useSignupStore(
    (state) => state.isPhoneVerified,
  );

  const resetSignup = useSignupStore(
    (state) => state.reset,
  );

  const [serverError, setServerError] =
    useState("");

  const [isLoading, setIsLoading] =
    useState(false);

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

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

  /**
   * Protect this screen.
   *
   * User must complete phone verification
   * before reaching signup details.
   */
  useEffect(() => {
    if (!phone || !isPhoneVerified) {
      router.replace("/signup-phone");
    }
  }, [phone, isPhoneVerified]);

  /**
   * Scroll to the bottom when a password
   * input receives focus.
   *
   * This gives Android enough time to open
   * the keyboard before moving the input
   * above it.
   */
  const scrollToBottom = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({
        animated: true,
      });
    }, 300);
  };

  /**
   * Register driver.
   */
  const handleRegister = async (
    data: SignupFormData,
  ) => {
    setServerError("");

    if (!phone || !isPhoneVerified) {
      setServerError(
        "Phone verification is required. Please start again.",
      );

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
        setServerError(
          "Something went wrong. Please try again.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={
        Platform.OS === "ios"
          ? "padding"
          : "height"
      }
    >
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={
          styles.scrollContent
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          {/* Branding */}
          <View style={styles.brandContainer}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>
                H
              </Text>
            </View>

            <Text style={styles.brandName}>
              HireD
            </Text>
          </View>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>
              Complete your profile
            </Text>

            <Text style={styles.subtitle}>
              Enter your details to create your
              driver account.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            {/* Name */}
            <View style={styles.field}>
              <Text style={styles.label}>
                Full Name
              </Text>

              <Controller
                control={control}
                name="name"
                render={({
                  field: {
                    onChange,
                    onBlur,
                    value,
                  },
                  fieldState: { error },
                }) => (
                  <>
                    <TextInput
                      value={value}
                      onChangeText={(text) => {
                        setServerError("");
                        onChange(text);
                      }}
                      onBlur={onBlur}
                      placeholder="Enter your full name"
                      placeholderTextColor={
                        COLORS.textMuted
                      }
                      autoCapitalize="words"
                      autoCorrect={false}
                      style={[
                        styles.input,
                        error &&
                          styles.inputError,
                      ]}
                      editable={!isLoading}
                    />

                    {error ? (
                      <Text
                        style={styles.fieldError}
                      >
                        {error.message}
                      </Text>
                    ) : null}
                  </>
                )}
              />
            </View>

            {/* Email */}
            <View style={styles.field}>
              <Text style={styles.label}>
                Email
              </Text>

              <Controller
                control={control}
                name="email"
                render={({
                  field: {
                    onChange,
                    onBlur,
                    value,
                  },
                  fieldState: { error },
                }) => (
                  <>
                    <TextInput
                      value={value}
                      onChangeText={(text) => {
                        setServerError("");
                        onChange(text);
                      }}
                      onBlur={onBlur}
                      placeholder="Enter your email"
                      placeholderTextColor={
                        COLORS.textMuted
                      }
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={[
                        styles.input,
                        error &&
                          styles.inputError,
                      ]}
                      editable={!isLoading}
                    />

                    {error ? (
                      <Text
                        style={styles.fieldError}
                      >
                        {error.message}
                      </Text>
                    ) : null}
                  </>
                )}
              />
            </View>

            {/* Phone */}
            <View style={styles.field}>
              <Text style={styles.label}>
                Phone Number
              </Text>

              <View style={styles.phoneContainer}>
                <Text style={styles.countryCode}>
                  +91
                </Text>

                <TextInput
                  value={phone}
                  editable={false}
                  style={styles.phoneInput}
                />
              </View>
            </View>

            {/* Password */}
            <View style={styles.field}>
              <Text style={styles.label}>
                Password
              </Text>

              <Controller
                control={control}
                name="password"
                render={({
                  field: {
                    onChange,
                    onBlur,
                    value,
                  },
                  fieldState: { error },
                }) => (
                  <>
                    <View
                      style={[
                        styles.passwordContainer,
                        error &&
                          styles.inputError,
                      ]}
                    >
                      <TextInput
                        value={value}
                        onChangeText={(text) => {
                          setServerError("");
                          onChange(text);
                        }}
                        onBlur={onBlur}
                        onFocus={scrollToBottom}
                        placeholder="Create a password"
                        placeholderTextColor={
                          COLORS.textMuted
                        }
                        secureTextEntry={
                          !showPassword
                        }
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={styles.passwordInput}
                        editable={!isLoading}
                      />

                      <Pressable
                        onPress={() =>
                          setShowPassword(
                            (previous) =>
                              !previous,
                          )
                        }
                        disabled={isLoading}
                        hitSlop={10}
                        style={styles.eyeButton}
                      >
                        <Text
                          style={styles.eyeText}
                        >
                          {showPassword
                            ? "Hide"
                            : "Show"}
                        </Text>
                      </Pressable>
                    </View>

                    {error ? (
                      <Text
                        style={styles.fieldError}
                      >
                        {error.message}
                      </Text>
                    ) : null}
                  </>
                )}
              />
            </View>

            {/* Confirm Password */}
            <View style={styles.field}>
              <Text style={styles.label}>
                Confirm Password
              </Text>

              <Controller
                control={control}
                name="confirmPassword"
                render={({
                  field: {
                    onChange,
                    onBlur,
                    value,
                  },
                  fieldState: { error },
                }) => (
                  <>
                    <View
                      style={[
                        styles.passwordContainer,
                        error &&
                          styles.inputError,
                      ]}
                    >
                      <TextInput
                        value={value}
                        onChangeText={(text) => {
                          setServerError("");
                          onChange(text);
                        }}
                        onBlur={onBlur}
                        onFocus={scrollToBottom}
                        placeholder="Confirm your password"
                        placeholderTextColor={
                          COLORS.textMuted
                        }
                        secureTextEntry={
                          !showConfirmPassword
                        }
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={styles.passwordInput}
                        editable={!isLoading}
                      />

                      <Pressable
                        onPress={() =>
                          setShowConfirmPassword(
                            (previous) =>
                              !previous,
                          )
                        }
                        disabled={isLoading}
                        hitSlop={10}
                        style={styles.eyeButton}
                      >
                        <Text
                          style={styles.eyeText}
                        >
                          {showConfirmPassword
                            ? "Hide"
                            : "Show"}
                        </Text>
                      </Pressable>
                    </View>

                    {error ? (
                      <Text
                        style={styles.fieldError}
                      >
                        {error.message}
                      </Text>
                    ) : null}
                  </>
                )}
              />
            </View>

            {/* Server Error */}
            {serverError ? (
              <View
                style={styles.errorContainer}
              >
                <Text style={styles.errorText}>
                  {serverError}
                </Text>
              </View>
            ) : null}

            {/* Create Account */}
            <Pressable
              onPress={handleSubmit(
                handleRegister,
              )}
              disabled={isLoading}
              style={({ pressed }) => [
                styles.button,
                pressed &&
                  styles.buttonPressed,
                isLoading &&
                  styles.buttonDisabled,
              ]}
            >
              {isLoading ? (
                <ActivityIndicator
                  size="small"
                  color={COLORS.white}
                />
              ) : (
                <Text
                  style={styles.buttonText}
                >
                  Create Account
                </Text>
              )}
            </Pressable>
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

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    paddingBottom: 180,
  },

  content: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 40,
  },

  brandContainer: {
    alignItems: "center",
    marginBottom: 36,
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
    gap: 18,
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
    lineHeight: 18,
  },

  phoneContainer: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.borderLight,
  },

  countryCode: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: "600",
    paddingLeft: 16,
    paddingRight: 12,
  },

  phoneInput: {
    flex: 1,
    height: "100%",
    color: COLORS.textSecondary,
    fontSize: 16,
  },

  passwordContainer: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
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
    fontWeight: "600",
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

  button: {
    height: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    marginTop: 4,
  },

  buttonPressed: {
    opacity: 0.85,
  },

  buttonDisabled: {
    opacity: 0.6,
  },

  buttonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "700",
  },
});