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

import { useTheme } from "../../context/ThemeContext";
import { sendDriverOtp } from "../../services/signup.service";
import { useSignupStore } from "../../store/signup.store";
import {
  PhoneIcon,
  ArrowLeftIcon,
  ShieldCheckIcon,
} from "../../components/forms/AuthIcons";

export default function SignupPhoneScreen() {
  const { theme, isDark } = useTheme();
  const [phone, setPhone] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isPhoneFocused, setIsPhoneFocused] = useState(false);

  const setSignupPhone = useSignupStore((state) => state.setPhone);
  const setPhoneVerified = useSignupStore((state) => state.setPhoneVerified);

  const handleSendOtp = async () => {
    const trimmedPhone = phone.trim();
    setErrorMessage("");

    if (!/^\d{10}$/.test(trimmedPhone)) {
      setErrorMessage("Please enter a valid 10-digit mobile number.");
      return;
    }

    try {
      setIsLoading(true);
      await sendDriverOtp({ phone: trimmedPhone });

      setSignupPhone(trimmedPhone);
      setPhoneVerified(false);
      router.push("/signup-otp");
    } catch (error: any) {
      console.error("Send OTP error:", error);
      const msg =
        error?.response?.data?.error?.message ||
        "Unable to send OTP. Please check your connection and try again.";
      setErrorMessage(msg);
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
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centerWrapper}>
          {/* Top Bar with Back Button */}
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.replace("/login")}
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
                Sign In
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
                STEP 1 OF 3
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
                { width: "33.3%", backgroundColor: theme.primary },
              ]}
            />
          </View>

          {/* Card Container */}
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
                <PhoneIcon color={theme.primary} size={24} />
              </View>

              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Driver Registration
              </Text>

              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Enter your mobile number to receive a 6-digit one-time verification code.
              </Text>
            </View>

            {/* Form */}
            <View style={styles.form}>
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textPrimary }]}>
                  Mobile Number
                </Text>

                <View
                  style={[
                    styles.inputContainer,
                    {
                      backgroundColor: isDark
                        ? theme.surfaceElevated
                        : theme.surface,
                      borderColor: errorMessage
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
                    <Text style={[styles.countryFlag]}>🇮🇳</Text>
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
                    value={phone}
                    onChangeText={(value) => {
                      const digitsOnly = value.replace(/\D/g, "");
                      setPhone(digitsOnly.slice(0, 10));
                      setErrorMessage("");
                    }}
                    onFocus={() => setIsPhoneFocused(true)}
                    onBlur={() => setIsPhoneFocused(false)}
                    placeholder="Enter 10-digit number"
                    placeholderTextColor={theme.textMuted}
                    keyboardType="phone-pad"
                    maxLength={10}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[styles.inputField, { color: theme.textPrimary }]}
                    editable={!isLoading}
                  />
                </View>
              </View>

              {/* Error Message */}
              {errorMessage ? (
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
                    {errorMessage}
                  </Text>
                </View>
              ) : null}

              {/* Action Button */}
              <Pressable
                onPress={handleSendOtp}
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
                  <Text style={styles.actionButtonText}>Get Verification Code</Text>
                )}
              </Pressable>

              {/* Terms & Privacy Note */}
              <Text
                style={[
                  styles.termsNote,
                  { color: theme.textMuted },
                ]}
              >
                By continuing, you agree to receive SMS verification for your HireD driver profile.
              </Text>
            </View>
          </View>

          {/* Security Footer */}
          <View style={styles.trustFooter}>
            <ShieldCheckIcon color={theme.textMuted} size={15} />
            <Text style={[styles.trustText, { color: theme.textMuted }]}>
              Verified Carrier Platform • HireD TMS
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
    gap: 18,
  },

  field: {
    gap: 8,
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

  countryPill: {
    flexDirection: "row",
    alignItems: "center",
    height: "100%",
    paddingHorizontal: 12,
    gap: 6,
    borderRightWidth: 1,
  },

  countryFlag: {
    fontSize: 16,
  },

  countryCode: {
    fontSize: 15,
    fontWeight: "700",
  },

  inputField: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: "500",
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
    marginTop: 4,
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

  termsNote: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 4,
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