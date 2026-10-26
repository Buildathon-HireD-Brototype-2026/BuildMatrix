import React, { useState, useRef, useEffect, useCallback } from "react";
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

import { useTheme } from "../../context/ThemeContext";
import { forgotPassword } from "../../services/auth.service";
import {
  PhoneIcon,
  CheckCircleFilledIcon,
  XCircleIcon,
} from "../../components/forms/AuthIcons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthHeader, AuthTopBar } from "../../components/forms/AuthHeader";

export default function ForgotPasswordPhoneScreen() {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  // Pre-fill phone if the user had already typed one on the login screen
  const { phone: phoneParam } = useLocalSearchParams<{ phone?: string }>();
  const initialPhone = phoneParam
    ? String(phoneParam).replace(/\D/g, "").slice(0, 10)
    : "";

  const [phone, setPhone] = useState(initialPhone);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [demoOtpHint, setDemoOtpHint] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isPhoneFocused, setIsPhoneFocused] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const phoneInputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);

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

  const isPhoneValid = /^\d{10}$/.test(phone.trim());

  const handleSendOtp = async () => {
    Keyboard.dismiss();
    const trimmedPhone = phone.trim();

    if (errorMessage) setErrorMessage("");
    if (successMessage) setSuccessMessage("");
    if (demoOtpHint) setDemoOtpHint("");

    if (!/^\d{10}$/.test(trimmedPhone)) {
      setErrorMessage("Please enter a valid 10-digit phone number.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await forgotPassword(trimmedPhone);
      const data = response.data;

      // If bypass mode is active, show the demo OTP hint
      if (data?.bypass && data?.demoOtp) {
        setDemoOtpHint(`Use demo OTP: ${data.demoOtp}`);
      }

      setSuccessMessage(
        "If an account exists for this phone, you will receive an OTP to reset your password.",
      );

      // Navigate to the reset screen, forwarding bypass settings so
      // the reset screen can show the bypass banner without another API call
      setTimeout(() => {
        router.push({
          pathname: "/forgot-password-reset",
          params: {
            phone: trimmedPhone,
            bypass: data?.bypass ? "true" : "false",
            demoOtp: data?.demoOtp || "",
          },
        });
      }, 600);
    } catch (error: any) {
      console.error("❌ [ForgotPasswordPhoneScreen] Error:", error);
      const resData = error?.response?.data;
      let rawMsg =
        resData?.message ||
        resData?.error?.message ||
        (typeof resData?.error === "string" ? resData.error : null);

      if (rawMsg && typeof rawMsg === "string") {
        setErrorMessage(rawMsg);
      } else if (error?.code === "ECONNABORTED" || error?.message?.includes("timeout")) {
        setErrorMessage("Request timed out. Please verify server is running.");
      } else if (error?.code === "ERR_NETWORK" || !error?.response) {
        setErrorMessage("Unable to connect to server. Please check your network.");
      } else {
        setErrorMessage("Something went wrong. Please try again.");
      }
    } finally {
      setIsLoading(false);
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
            title="Forgot Password"
            subtitle="Enter your registered phone number"
            compact={keyboardHeight > 0}
            hideTopActions
          />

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

                <Pressable
                  onPress={() => phoneInputRef.current?.focus()}
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: errorMessage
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
                      borderColor: errorMessage
                        ? theme.error
                        : isPhoneFocused
                        ? theme.primary
                        : theme.border,
                      borderWidth: isPhoneFocused || errorMessage ? 1.8 : 1.2,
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
                    <Text style={[styles.countryCode, { color: theme.textPrimary }]}>
                      +91
                    </Text>
                  </View>

                  <TextInput
                    ref={phoneInputRef}
                    value={phone}
                    onChangeText={(text) => {
                      const digitsOnly = text.replace(/\D/g, "");
                      setPhone(digitsOnly.slice(0, 10));
                      if (errorMessage) setErrorMessage("");
                      if (successMessage) setSuccessMessage("");
                      if (demoOtpHint) setDemoOtpHint("");
                    }}
                    onFocus={() => {
                      setIsPhoneFocused(true);
                      scrollToField(0);
                    }}
                    onBlur={() => setIsPhoneFocused(false)}
                    placeholder="Enter registered phone number"
                    placeholderTextColor={theme.textMuted}
                    keyboardType="phone-pad"
                    maxLength={10}
                    returnKeyType="done"
                    blurOnSubmit={false}
                    onSubmitEditing={handleSendOtp}
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    autoCapitalize="none"
                    autoCorrect={false}
                    spellCheck={false}
                    style={[styles.inputField, { color: theme.textPrimary }]}
                    editable={!isLoading}
                  />

                  {phone && phone.length > 0 && !isLoading ? (
                    <Pressable
                      onPress={() => {
                        setPhone("");
                        phoneInputRef.current?.focus();
                      }}
                      hitSlop={8}
                      style={styles.clearBtn}
                    >
                      <XCircleIcon color={theme.textMuted} size={16} />
                    </Pressable>
                  ) : null}
                </Pressable>
              </View>

              {/* Demo OTP Hint Banner */}
              {demoOtpHint ? (
                <View
                  style={[
                    styles.hintContainer,
                    {
                      backgroundColor: isDark
                        ? "rgba(80, 85, 247, 0.12)"
                        : "rgba(80, 85, 247, 0.08)",
                      borderColor: theme.primary,
                    },
                  ]}
                >
                  <CheckCircleFilledIcon color={theme.primary} size={16} />
                  <Text style={[styles.hintText, { color: theme.primary }]}>
                    {demoOtpHint}
                  </Text>
                </View>
              ) : null}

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
              {errorMessage ? (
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
                    {errorMessage}
                  </Text>
                </View>
              ) : null}

              {/* Submit Button */}
              <Pressable
                onPress={handleSendOtp}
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
                  <Text style={styles.submitButtonText}>Send Reset OTP</Text>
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
  inputField: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    paddingVertical: 10,
  },
  clearBtn: {
    padding: 6,
  },
  hintContainer: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  hintText: {
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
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
});
