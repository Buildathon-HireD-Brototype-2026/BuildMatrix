import React, { useState, useRef, useCallback, useEffect, useMemo } from "react";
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
  CheckIcon,
  ShieldCheckIcon,
} from "../../components/forms/AuthIcons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CloseIcon } from "../../components/profile/ProfileIcons";
import { AuthHeader, AuthTopBar } from "../../components/forms/AuthHeader";

export default function SignupDetailsScreen() {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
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

  const [focusedField, setFocusedField] = useState<
    "name" | "email" | "password" | "confirmPassword" | null
  >(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Dynamic keyboard listeners for both Android and iOS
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

  const scrollToTarget = useCallback(
    (target: "name" | "email" | "password" | "confirmPassword") => {
      setTimeout(() => {
        if (!scrollViewRef.current) return;
        if (target === "name") {
          scrollViewRef.current.scrollTo({ y: 0, animated: true });
        } else if (target === "email") {
          scrollViewRef.current.scrollTo({ y: 130, animated: true });
        } else if (target === "password") {
          scrollViewRef.current.scrollTo({ y: 280, animated: true });
        } else if (target === "confirmPassword") {
          scrollViewRef.current.scrollToEnd({ animated: true });
        }
      }, Platform.OS === "ios" ? 80 : 160);
    },
    [],
  );

  const isSubmittedRef = useRef(false);

  // Require phone verification before accessing this step (mount check only)
  useEffect(() => {
    const currentPhone = useSignupStore.getState().phone;
    const currentVerified = useSignupStore.getState().isPhoneVerified;
    if (!currentPhone || !currentVerified) {
      router.replace("/signup-phone");
    }
  }, []);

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

  const nameValue = watch("name");
  const emailValue = watch("email");
  const passwordValue = watch("password");
  const confirmPasswordValue = watch("confirmPassword");

  // Real-time validity states
  const isNameValid =
    (nameValue || "").trim().length >= 3 &&
    /^[a-zA-Z\s.'-]+$/.test((nameValue || "").trim()) &&
    ((nameValue || "").trim().match(/[a-zA-Z]/g) || []).length >= 2;
  const isEmailValid =
    /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test((emailValue || "").trim());
  const trimmedPasswordValue = (passwordValue || "").trim();
  const trimmedConfirmPasswordValue = (confirmPasswordValue || "").trim();
  const isPasswordMatch =
    trimmedPasswordValue.length > 0 &&
    trimmedConfirmPasswordValue.length > 0 &&
    trimmedPasswordValue === trimmedConfirmPasswordValue;

  // Password criteria verification
  const passwordCriteria = useMemo(() => {
    const pwd = (passwordValue || "").trim();
    return [
      {
        id: "len",
        label: "At least 8 characters",
        met: pwd.length >= 8,
      },
      {
        id: "upper",
        label: "At least one uppercase letter (A-Z)",
        met: /[A-Z]/.test(pwd),
      },
      {
        id: "num",
        label: "At least one number (0-9)",
        met: /\d/.test(pwd),
      },
      {
        id: "sym",
        label: "At least one symbol (!@#$%...)",
        met: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?`~]/.test(pwd),
      },
    ];
  }, [passwordValue]);

  // Password strength calculation
  const pwdStrength = useMemo(() => {
    const pwd = (passwordValue || "").trim();
    if (!pwd) return { score: 0, label: "", color: theme.border };
    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (/[A-Z]/.test(pwd)) score += 1;
    if (/\d/.test(pwd)) score += 1;
    if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?`~]/.test(pwd)) score += 1;

    switch (score) {
      case 1:
        return { score: 1, label: "Weak", color: theme.error };
      case 2:
        return { score: 2, label: "Fair", color: theme.warning };
      case 3:
        return { score: 3, label: "Good", color: theme.secondary };
      case 4:
        return { score: 4, label: "Strong", color: theme.tertiary };
      default:
        return { score: 1, label: "Weak", color: theme.error };
    }
  }, [passwordValue, theme]);

  const handleRegister = async (data: SignupFormData) => {
    Keyboard.dismiss();
    if (serverError) setServerError("");

    if (!phone) {
      setServerError("Phone number missing. Please restart signup.");
      return;
    }

    const trimmedName = data.name.trim();
    const trimmedEmail = data.email.trim();
    const trimmedPassword = data.password.trim();
    const trimmedConfirmPassword = data.confirmPassword.trim();

    if (
      trimmedName.length < 3 ||
      !/^[a-zA-Z\s.'-]+$/.test(trimmedName) ||
      (trimmedName.match(/[a-zA-Z]/g) || []).length < 2
    ) {
      setServerError("Name must be at least 3 characters and contain valid letters.");
      return;
    }

    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmedEmail)) {
      setServerError("Please enter a valid email address with a valid domain.");
      return;
    }

    if (trimmedPassword !== trimmedConfirmPassword) {
      setServerError("Passwords do not match.");
      return;
    }

    if (
      trimmedPassword.length < 8 ||
      !/[A-Z]/.test(trimmedPassword) ||
      !/\d/.test(trimmedPassword) ||
      !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?`~]/.test(trimmedPassword)
    ) {
      setServerError(
        "Password must be at least 8 characters and include at least one uppercase letter, one number, and one symbol.",
      );
      return;
    }

    try {
      setIsLoading(true);

      const registeredPhone = phone.trim();

      await registerDriver({
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        phone: registeredPhone,
        password: trimmedPassword,
      });

      // Redirect cleanly to Login screen without auto-filling phone so user validates their credentials
      router.replace({
        pathname: "/login",
        params: { registered: "true" },
      });

      // Clear signup store after navigating
      reset();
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
      <AuthTopBar onBack={() => router.replace("/signup-phone")} />
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: keyboardHeight > 0
              ? (Platform.OS === "ios" ? 140 : 160)
              : Math.max(insets.bottom, 24) + 16,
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
            title="Create Account"
            subtitle="Fill in your profile details to finish signup"
            stepNumber={3}
            totalSteps={3}
            compact={keyboardHeight > 0}
            hideTopActions
          />

          {/* Verified Phone Card */}
            {formattedPhone ? (
              <View
                style={[
                  styles.verifiedPhoneCard,
                  keyboardHeight > 0 && styles.verifiedPhoneCardCompact,
                  {
                    backgroundColor: isDark
                      ? "rgba(5, 150, 105, 0.12)"
                      : theme.tertiaryContainer,
                    borderColor: theme.tertiary,
                  },
                ]}
              >
                <View style={styles.phoneCardLeft}>
                  <View
                    style={[
                      styles.phoneIconCircle,
                      { backgroundColor: theme.tertiary },
                    ]}
                  >
                    <ShieldCheckIcon color="#FFFFFF" size={14} />
                  </View>
                  <View>
                    <Text
                      style={[
                        styles.verifiedPhoneLabel,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Verified Phone Number
                    </Text>
                    <Text
                      style={[
                        styles.verifiedPhoneNumber,
                        { color: theme.textPrimary },
                      ]}
                    >
                      {formattedPhone}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => router.replace("/signup-phone")}
                  hitSlop={8}
                  style={styles.changePhoneBtn}
                >
                  <Text
                    style={[
                      styles.changePhoneText,
                      { color: theme.tertiary },
                    ]}
                  >
                    Change
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* Card 1: Personal Information */}
            <View
              style={[
                styles.sectionCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={styles.sectionHeaderRow}>
                <View
                  style={[
                    styles.sectionIconBox,
                    {
                      backgroundColor: isDark
                        ? "rgba(80, 85, 247, 0.15)"
                        : theme.primaryContainer,
                    },
                  ]}
                >
                  <UserIcon color={theme.primary} size={16} />
                </View>
                <View>
                  <Text
                    style={[
                      styles.sectionHeading,
                      { color: theme.textPrimary },
                    ]}
                  >
                    Personal Information
                  </Text>
                  <Text
                    style={[
                      styles.sectionSubheading,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Your legal name and primary email
                  </Text>
                </View>
              </View>

              <View style={styles.formFields}>
                {/* Field: Full Name */}
                <View style={styles.field}>
                  <View style={styles.labelRow}>
                    <Text
                      style={[
                        styles.label,
                        { color: focusedField === "name" ? theme.primary : theme.textSecondary },
                      ]}
                    >
                      Full Name *
                    </Text>
                    {isNameValid && (
                      <View style={styles.validCheckBadge}>
                        <CheckIcon color={theme.tertiary} size={13} />
                        <Text
                          style={[
                            styles.validCheckText,
                            { color: theme.tertiary },
                          ]}
                        >
                          Valid
                        </Text>
                      </View>
                    )}
                  </View>

                  <Controller
                    control={control}
                    name="name"
                    render={({ field: { value, onChange } }) => {
                      const isError = !!errors.name;
                      const isFocused = focusedField === "name";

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
                                : isFocused
                                ? isDark
                                  ? "rgba(80, 85, 247, 0.1)"
                                  : "rgba(80, 85, 247, 0.05)"
                                : isDark
                                ? theme.surfaceElevated
                                : theme.surfaceContainer,
                              borderColor: isError
                                ? theme.error
                                : isFocused
                                ? theme.primary
                                : theme.border,
                              borderWidth: isFocused || isError ? 1.8 : 1.2,
                              shadowColor: isFocused ? theme.primary : "transparent",
                              shadowOffset: { width: 0, height: 2 },
                              shadowOpacity: isFocused ? 0.18 : 0,
                              shadowRadius: 6,
                              elevation: isFocused ? 2 : 0,
                            },
                          ]}
                        >
                          <View style={styles.inputPrefixIcon}>
                            <UserIcon
                              color={
                                isFocused ? theme.primary : theme.textSecondary
                              }
                              size={16}
                            />
                          </View>

                          <TextInput
                            ref={nameInputRef}
                            value={value}
                            onChangeText={(text) => {
                              onChange(text);
                              if (serverError) setServerError("");
                              if (errors.name) clearErrors("name");
                            }}
                            onFocus={() => {
                              setFocusedField("name");
                              scrollToTarget("name");
                            }}
                            onBlur={() => setFocusedField(null)}
                            placeholder="e.g. Rafi Ahmed"
                            placeholderTextColor={theme.textMuted}
                            returnKeyType="next"
                            blurOnSubmit={false}
                            onSubmitEditing={() =>
                              emailInputRef.current?.focus()
                            }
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

                          {value.length > 0 && isFocused && (
                            <Pressable
                              onPress={() => onChange("")}
                              hitSlop={8}
                              style={styles.clearBtn}
                            >
                              <CloseIcon color={theme.textMuted} size={14} />
                            </Pressable>
                          )}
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

                {/* Field: Email Address */}
                <View style={styles.field}>
                  <View style={styles.labelRow}>
                    <Text
                      style={[
                        styles.label,
                        { color: focusedField === "email" ? theme.primary : theme.textSecondary },
                      ]}
                    >
                      Email Address *
                    </Text>
                    {isEmailValid && (
                      <View style={styles.validCheckBadge}>
                        <CheckIcon color={theme.tertiary} size={13} />
                        <Text
                          style={[
                            styles.validCheckText,
                            { color: theme.tertiary },
                          ]}
                        >
                          Valid Email
                        </Text>
                      </View>
                    )}
                  </View>

                  <Controller
                    control={control}
                    name="email"
                    render={({ field: { value, onChange } }) => {
                      const isError = !!errors.email;
                      const isFocused = focusedField === "email";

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
                                : isFocused
                                ? isDark
                                  ? "rgba(80, 85, 247, 0.1)"
                                  : "rgba(80, 85, 247, 0.05)"
                                : isDark
                                ? theme.surfaceElevated
                                : theme.surfaceContainer,
                              borderColor: isError
                                ? theme.error
                                : isFocused
                                ? theme.primary
                                : theme.border,
                              borderWidth: isFocused || isError ? 1.8 : 1.2,
                              shadowColor: isFocused ? theme.primary : "transparent",
                              shadowOffset: { width: 0, height: 2 },
                              shadowOpacity: isFocused ? 0.18 : 0,
                              shadowRadius: 6,
                              elevation: isFocused ? 2 : 0,
                            },
                          ]}
                        >
                          <View style={styles.inputPrefixIcon}>
                            <MailIcon
                              color={
                                isFocused ? theme.primary : theme.textSecondary
                              }
                              size={16}
                            />
                          </View>

                          <TextInput
                            ref={emailInputRef}
                            value={value}
                            onChangeText={(text) => {
                              onChange(text);
                              if (serverError) setServerError("");
                              if (errors.email) clearErrors("email");
                            }}
                            onFocus={() => {
                              setFocusedField("email");
                              scrollToTarget("email");
                            }}
                            onBlur={() => setFocusedField(null)}
                            placeholder="e.g. driver@hired.com"
                            placeholderTextColor={theme.textMuted}
                            keyboardType="email-address"
                            returnKeyType="next"
                            blurOnSubmit={false}
                            onSubmitEditing={() =>
                              passwordInputRef.current?.focus()
                            }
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

                          {value.length > 0 && isFocused && (
                            <Pressable
                              onPress={() => onChange("")}
                              hitSlop={8}
                              style={styles.clearBtn}
                            >
                              <CloseIcon color={theme.textMuted} size={14} />
                            </Pressable>
                          )}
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
              </View>
            </View>

            {/* Card 2: Security & Password */}
            <View
              style={[
                styles.sectionCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={styles.sectionHeaderRow}>
                <View
                  style={[
                    styles.sectionIconBox,
                    {
                      backgroundColor: isDark
                        ? "rgba(80, 85, 247, 0.15)"
                        : theme.primaryContainer,
                    },
                  ]}
                >
                  <LockIcon color={theme.primary} size={16} />
                </View>
                <View>
                  <Text
                    style={[
                      styles.sectionHeading,
                      { color: theme.textPrimary },
                    ]}
                  >
                    Account Password
                  </Text>
                  <Text
                    style={[
                      styles.sectionSubheading,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Create a secure password for signing in
                  </Text>
                </View>
              </View>

              <View style={styles.formFields}>
                {/* Field: Password */}
                <View style={styles.field}>
                  <View style={styles.labelRow}>
                    <Text
                      style={[
                        styles.label,
                        { color: focusedField === "password" ? theme.primary : theme.textSecondary },
                      ]}
                    >
                      Password *
                    </Text>
                    {pwdStrength.label ? (
                      <Text
                        style={[
                          styles.strengthBadgeText,
                          { color: pwdStrength.color },
                        ]}
                      >
                        {pwdStrength.label}
                      </Text>
                    ) : null}
                  </View>

                  <Controller
                    control={control}
                    name="password"
                    render={({ field: { value, onChange } }) => {
                      const isError = !!errors.password;
                      const isFocused = focusedField === "password";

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
                                : isFocused
                                ? isDark
                                  ? "rgba(80, 85, 247, 0.1)"
                                  : "rgba(80, 85, 247, 0.05)"
                                : isDark
                                ? theme.surfaceElevated
                                : theme.surfaceContainer,
                              borderColor: isError
                                ? theme.error
                                : isFocused
                                ? theme.primary
                                : theme.border,
                              borderWidth: isFocused || isError ? 1.8 : 1.2,
                              shadowColor: isFocused ? theme.primary : "transparent",
                              shadowOffset: { width: 0, height: 2 },
                              shadowOpacity: isFocused ? 0.18 : 0,
                              shadowRadius: 6,
                              elevation: isFocused ? 2 : 0,
                            },
                          ]}
                        >
                          <View style={styles.inputPrefixIcon}>
                            <LockIcon
                              color={
                                isFocused ? theme.primary : theme.textSecondary
                              }
                              size={16}
                            />
                          </View>

                          <TextInput
                            ref={passwordInputRef}
                            value={value}
                            onChangeText={(text) => {
                              onChange(text.trim());
                              if (serverError) setServerError("");
                              if (errors.password) clearErrors("password");
                            }}
                            onFocus={() => {
                              setFocusedField("password");
                              scrollToTarget("password");
                            }}
                            onBlur={() => {
                              setFocusedField(null);
                              onChange(value?.trim() ?? "");
                            }}
                            placeholder="At least 8 characters"
                            placeholderTextColor={theme.textMuted}
                            secureTextEntry={!showPassword}
                            returnKeyType="next"
                            blurOnSubmit={false}
                            onSubmitEditing={() =>
                              confirmPasswordInputRef.current?.focus()
                            }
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
                              <EyeOffIcon
                                color={theme.textSecondary}
                                size={18}
                              />
                            ) : (
                              <EyeIcon
                                color={theme.textSecondary}
                                size={18}
                              />
                            )}
                          </Pressable>
                        </Pressable>
                      );
                    }}
                  />

                  {/* Dynamic Password Strength Progress Bar */}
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

                  {/* Interactive Password Criteria Checklist */}
                  <View style={styles.criteriaBox}>
                    {passwordCriteria.map((crit) => (
                      <View key={crit.id} style={styles.critRow}>
                        <View
                          style={[
                            styles.critCircle,
                            {
                              backgroundColor: crit.met
                                ? theme.tertiary
                                : "transparent",
                              borderColor: crit.met
                                ? theme.tertiary
                                : theme.border,
                            },
                          ]}
                        >
                          {crit.met && (
                            <CheckIcon color="#FFFFFF" size={9} />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.critText,
                            {
                              color: crit.met
                                ? theme.textPrimary
                                : theme.textMuted,
                              fontWeight: crit.met ? "600" : "400",
                            },
                          ]}
                        >
                          {crit.label}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {errors.password ? (
                    <Text style={[styles.fieldError, { color: theme.error }]}>
                      {errors.password.message}
                    </Text>
                  ) : null}
                </View>

                {/* Field: Confirm Password */}
                <View style={styles.field}>
                  <View style={styles.labelRow}>
                    <Text
                      style={[
                        styles.label,
                        { color: focusedField === "confirmPassword" ? theme.primary : theme.textSecondary },
                      ]}
                    >
                      Confirm Password *
                    </Text>
                    {isPasswordMatch ? (
                      <View style={styles.validCheckBadge}>
                        <CheckIcon color={theme.tertiary} size={13} />
                        <Text
                          style={[
                            styles.validCheckText,
                            { color: theme.tertiary },
                          ]}
                        >
                          Passwords Match
                        </Text>
                      </View>
                    ) : confirmPasswordValue && confirmPasswordValue.length > 0 ? (
                      <View style={styles.validCheckBadge}>
                        <Text
                          style={[
                            styles.validCheckText,
                            { color: theme.error, fontSize: 11 },
                          ]}
                        >
                          Doesn't match
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Controller
                    control={control}
                    name="confirmPassword"
                    render={({ field: { value, onChange } }) => {
                      const isError = !!errors.confirmPassword;
                      const isFocused = focusedField === "confirmPassword";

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
                                : isFocused
                                ? isDark
                                  ? "rgba(80, 85, 247, 0.1)"
                                  : "rgba(80, 85, 247, 0.05)"
                                : isDark
                                ? theme.surfaceElevated
                                : theme.surfaceContainer,
                              borderColor: isError
                                ? theme.error
                                : isFocused
                                ? theme.primary
                                : theme.border,
                              borderWidth: isFocused || isError ? 1.8 : 1.2,
                              shadowColor: isFocused ? theme.primary : "transparent",
                              shadowOffset: { width: 0, height: 2 },
                              shadowOpacity: isFocused ? 0.18 : 0,
                              shadowRadius: 6,
                              elevation: isFocused ? 2 : 0,
                            },
                          ]}
                        >
                          <View style={styles.inputPrefixIcon}>
                            <LockIcon
                              color={
                                isFocused ? theme.primary : theme.textSecondary
                              }
                              size={16}
                            />
                          </View>

                          <TextInput
                            ref={confirmPasswordInputRef}
                            value={value}
                            onChangeText={(text) => {
                              onChange(text.trim());
                              if (serverError) setServerError("");
                              if (errors.confirmPassword)
                                clearErrors("confirmPassword");
                            }}
                            onFocus={() => {
                              setFocusedField("confirmPassword");
                              scrollToTarget("confirmPassword");
                            }}
                            onBlur={() => {
                              setFocusedField(null);
                              onChange(value?.trim() ?? "");
                            }}
                            placeholder="Re-type your password"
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
                              <EyeOffIcon
                                color={theme.textSecondary}
                                size={18}
                              />
                            ) : (
                              <EyeIcon
                                color={theme.textSecondary}
                                size={18}
                              />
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
              </View>
            </View>

            {/* Server Error Banner */}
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

            {/* Complete Registration Button */}
            <Pressable
              onPress={handleSubmit(handleRegister)}
              disabled={isLoading}
              style={({ pressed }) => [
                styles.submitButton,
                {
                  backgroundColor: theme.primary,
                  transform: [{ scale: pressed ? 0.985 : 1 }],
                  opacity: isLoading ? 0.7 : pressed ? 0.9 : 1,
                },
              ]}
            >
              {isLoading ? (
                <View style={styles.buttonInner}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.submitButtonText}>
                    Creating Account...
                  </Text>
                </View>
              ) : (
                <View style={styles.buttonInner}>
                  <Text style={styles.submitButtonText}>
                    Complete Registration →
                  </Text>
                </View>
              )}
            </Pressable>

            {/* Trust & Sign-In Link */}
            <View style={styles.footerNoteRow}>
              <View style={styles.trustBadge}>
                <ShieldCheckIcon color={theme.textMuted} size={14} />
                <Text
                  style={[styles.trustBadgeText, { color: theme.textMuted }]}
                >
                  256-bit Secure Driver Onboarding
                </Text>
              </View>

              <Pressable
                onPress={() => router.replace("/login")}
                hitSlop={8}
                style={styles.loginLinkBtn}
              >
                <Text style={[styles.loginPrompt, { color: theme.textSecondary }]}>
                  Already have an account?{" "}
                  <Text style={[styles.loginLinkHighlight, { color: theme.primary }]}>
                    Sign In
                  </Text>
                </Text>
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
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 36,
  },
  centerWrapper: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },
  verifiedPhoneCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  verifiedPhoneCardCompact: {
    paddingVertical: 6,
    marginBottom: 8,
  },
  phoneCardLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  phoneIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  verifiedPhoneLabel: {
    fontSize: 11,
    fontWeight: "500",
  },
  verifiedPhoneNumber: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  changePhoneBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  changePhoneText: {
    fontSize: 12,
    fontWeight: "700",
  },
  sectionCard: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  sectionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  sectionSubheading: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 1,
  },
  formFields: {
    gap: 16,
  },
  field: {
    gap: 6,
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
  },
  validCheckBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  validCheckText: {
    fontSize: 11,
    fontWeight: "700",
  },
  strengthBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    height: 52,
    paddingHorizontal: 12,
  },
  inputPrefixIcon: {
    width: 22,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  inputField: {
    flex: 1,
    height: "100%",
    fontSize: 15,
    fontWeight: "500",
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 4,
  },
  eyeButton: {
    padding: 6,
  },
  strengthBarRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 6,
  },
  strengthSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  criteriaBox: {
    marginTop: 8,
    gap: 6,
    paddingVertical: 4,
  },
  critRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  critCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.2,
    alignItems: "center",
    justifyContent: "center",
  },
  critText: {
    fontSize: 12,
  },
  fieldError: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  errorContainer: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  submitButton: {
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#5055F7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  footerNoteRow: {
    alignItems: "center",
    gap: 12,
    marginTop: 18,
  },
  trustBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  trustBadgeText: {
    fontSize: 11,
    fontWeight: "500",
  },
  loginLinkBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  loginPrompt: {
    fontSize: 13,
    fontWeight: "500",
  },
  loginLinkHighlight: {
    fontWeight: "700",
  },
});