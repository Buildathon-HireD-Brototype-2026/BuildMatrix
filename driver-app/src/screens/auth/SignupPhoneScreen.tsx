import { useState } from "react";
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

import { useTheme } from "../../context/ThemeContext";
import { sendDriverOtp } from "../../services/signup.service";
import { useSignupStore } from "../../store/signup.store";
import { PhoneIcon, ArrowLeftIcon } from "../../components/forms/AuthIcons";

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
    if (errorMessage) setErrorMessage("");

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
      const msg =
        error?.response?.data?.error?.message ||
        "Unable to send OTP. Please try again.";
      setErrorMessage(msg);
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
            onPress={() => router.replace("/login")}
            disabled={isLoading}
            style={styles.backButton}
            hitSlop={8}
          >
            <ArrowLeftIcon color={theme.textPrimary} size={18} />
            <Text style={[styles.backText, { color: theme.textPrimary }]}>
              Back to Sign In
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
                Create Account
              </Text>
            </View>

            {/* Form */}
            <View style={styles.form}>
              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  Phone Number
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
                    value={phone}
                    onChangeText={(value) => {
                      const digitsOnly = value.replace(/\D/g, "").slice(0, 10);
                      setPhone(digitsOnly);
                      if (errorMessage) setErrorMessage("");
                    }}
                    onFocus={() => setIsPhoneFocused(true)}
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
                  <Text style={styles.actionButtonText}>Continue</Text>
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

  inputField: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 12,
    fontSize: 15,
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