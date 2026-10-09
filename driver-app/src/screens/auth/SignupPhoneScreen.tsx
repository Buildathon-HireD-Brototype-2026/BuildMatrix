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
import { router } from "expo-router";

import { useTheme } from "../../context/ThemeContext";
import { sendDriverOtp } from "../../services/signup.service";
import { useSignupStore } from "../../store/signup.store";
import {
  PhoneIcon,
  CheckCircleFilledIcon,
  XCircleIcon,
  SparklesIcon,
} from "../../components/forms/AuthIcons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthHeader, AuthTopBar } from "../../components/forms/AuthHeader";

export default function SignupPhoneScreen() {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isAlreadyRegistered, setIsAlreadyRegistered] = useState(false);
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

  const setSignupPhone = useSignupStore((state) => state.setPhone);
  const setPhoneVerified = useSignupStore((state) => state.setPhoneVerified);

  const isPhoneValid = /^\d{10}$/.test(phone.trim());

  const handleSendOtp = async () => {
    Keyboard.dismiss();
    const trimmedPhone = phone.trim();
    if (errorMessage) setErrorMessage("");
    if (isAlreadyRegistered) setIsAlreadyRegistered(false);

    if (!/^\d{10}$/.test(trimmedPhone)) {
      setErrorMessage("Please enter a valid 10-digit phone number.");
      return;
    }

    try {
      setIsLoading(true);
      await sendDriverOtp({ phone: trimmedPhone });

      setSignupPhone(trimmedPhone);
      setPhoneVerified(false);
      router.push("/signup-otp");
    } catch (error: any) {
      const serverCode =
        error?.response?.data?.error?.code ||
        error?.response?.data?.code;
      const rawMsg =
        error?.response?.data?.message ||
        error?.response?.data?.error?.message;

      if (
        serverCode === "DRIVER_PHONE_EXISTS" ||
        (typeof rawMsg === "string" && rawMsg.toLowerCase().includes("already exists"))
      ) {
        setIsAlreadyRegistered(true);
        setErrorMessage("This mobile number is already registered as a driver. Please sign in instead.");
      } else {
        setIsAlreadyRegistered(false);
        const msg =
          typeof rawMsg === "string"
            ? rawMsg
            : "Unable to send verification code. Please try again.";
        setErrorMessage(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickDemo = () => {
    setPhone("9888877777");
    if (errorMessage) setErrorMessage("");
    if (isAlreadyRegistered) setIsAlreadyRegistered(false);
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
          {/* Header */}
          <AuthHeader
            title="Create Account"
            subtitle="Enter your mobile number"
            stepNumber={1}
            totalSteps={3}
            compact={keyboardHeight > 0}
            hideTopActions
          />

            {/* Quick Demo Fill - auto-hidden when keyboard is open */}
            {!keyboardHeight ? (
              <Pressable
                onPress={handleQuickDemo}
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
                      value={phone}
                      onChangeText={(value) => {
                        const digitsOnly = value.replace(/\D/g, "").slice(0, 10);
                        setPhone(digitsOnly);
                        if (errorMessage) setErrorMessage("");
                        if (isAlreadyRegistered) setIsAlreadyRegistered(false);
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
                      returnKeyType="done"
                      onSubmitEditing={handleSendOtp}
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

                    {phone.length > 0 && !isLoading ? (
                      <Pressable
                        onPress={() => {
                          setPhone("");
                          if (errorMessage) setErrorMessage("");
                          if (isAlreadyRegistered) setIsAlreadyRegistered(false);
                          phoneInputRef.current?.focus();
                        }}
                        hitSlop={8}
                        style={styles.clearBtn}
                      >
                        <XCircleIcon color={theme.textMuted} size={16} />
                      </Pressable>
                    ) : null}
                  </Pressable>

                  {isAlreadyRegistered ? (
                    <View
                      style={[
                        styles.alreadyRegisteredBanner,
                        {
                          backgroundColor: isDark
                            ? "rgba(239, 68, 68, 0.12)"
                            : "#FEF2F2",
                          borderColor: theme.error,
                        },
                      ]}
                    >
                      <View style={styles.bannerRow}>
                        <XCircleIcon color={theme.error} size={15} />
                        <Text style={[styles.alreadyRegisteredText, { color: theme.error }]}>
                          Driver account already exists with this phone.
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => router.replace("/login")}
                        style={({ pressed }) => [
                          styles.signInInsteadBtn,
                          { backgroundColor: theme.primary },
                          pressed && { opacity: 0.85 },
                        ]}
                      >
                        <Text style={styles.signInInsteadText}>
                          Sign In Instead →
                        </Text>
                      </Pressable>
                    </View>
                  ) : errorMessage ? (
                    <Text style={[styles.fieldError, { color: theme.error }]}>
                      {errorMessage}
                    </Text>
                  ) : null}
                </View>

                {/* Submit Button */}
                <Pressable
                  onPress={handleSendOtp}
                  disabled={isLoading || !isPhoneValid}
                  style={({ pressed }) => [
                    styles.submitButton,
                    { backgroundColor: theme.primary },
                    pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
                    (!isPhoneValid || isLoading) && styles.submitButtonDisabled,
                  ]}
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.submitButtonText}>
                      Continue →
                    </Text>
                  )}
                </Pressable>

                {/* Sign In Link */}
                <View style={styles.signinRow}>
                  <Text style={[styles.signinText, { color: theme.textSecondary }]}>
                    Already have an account?{" "}
                  </Text>
                  <Pressable
                    onPress={() => router.replace("/login")}
                    disabled={isLoading}
                    hitSlop={6}
                  >
                    <Text style={[styles.signinLink, { color: theme.primary }]}>
                      Sign In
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
  inputField: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    paddingVertical: 10,
  },
  clearBtn: {
    padding: 6,
  },
  fieldError: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  submitButton: {
    minHeight: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  signinRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  signinText: {
    fontSize: 14,
    fontWeight: "500",
  },
  signinLink: {
    fontSize: 14,
    fontWeight: "700",
  },
  alreadyRegisteredBanner: {
    borderWidth: 1.2,
    borderRadius: 14,
    padding: 12,
    gap: 10,
    marginTop: 4,
  },
  bannerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  alreadyRegisteredText: {
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  signInInsteadBtn: {
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  signInInsteadText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
});