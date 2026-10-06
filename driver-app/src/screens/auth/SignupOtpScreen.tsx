import { useEffect, useState } from "react";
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

import { COLORS } from "../../constants/colors";
import { verifyDriverOtp } from "../../services/signup.service";
import { useSignupStore } from "../../store/signup.store";

export default function SignupOtpScreen() {
  const phone = useSignupStore(
    (state) => state.phone,
  );

  const setPhoneVerified = useSignupStore(
    (state) => state.setPhoneVerified,
  );

  const [otp, setOtp] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!phone) {
      router.replace("/signup-phone");
    }
  }, [phone]);

  const handleVerifyOtp = async () => {
    setErrorMessage("");

    const trimmedOtp = otp.trim();

    if (!trimmedOtp) {
      setErrorMessage("Please enter the OTP.");
      return;
    }

    if (!/^\d{6}$/.test(trimmedOtp)) {
      setErrorMessage("Please enter a valid 6-digit OTP.");
      return;
    }

    if (!phone) {
      setErrorMessage(
        "Phone number is missing. Please start again.",
      );
      return;
    }

    try {
      setIsLoading(true);

      await verifyDriverOtp({
        phone,
        otp_code: trimmedOtp,
      });

      setPhoneVerified(true);

      router.replace("/signup-details");
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message =
          error.response?.data?.error?.message ??
          "Invalid OTP. Please try again.";

        setErrorMessage(message);
      } else {
        setErrorMessage(
          "Something went wrong. Please try again.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePhone = () => {
    if (isLoading) {
      return;
    }

    router.back();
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
          {/* Branding */}
          <View style={styles.brandContainer}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>H</Text>
            </View>

            <Text style={styles.brandName}>HireD</Text>
          </View>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Verify OTP</Text>

            <Text style={styles.subtitle}>
              Enter the 6-digit code sent to
            </Text>

            <Text style={styles.phone}>
              +91 {phone || "XXXXXXXXXX"}
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>OTP</Text>

              <TextInput
                value={otp}
                onChangeText={(value) => {
                  const digitsOnly = value.replace(
                    /\D/g,
                    "",
                  );

                  setOtp(digitsOnly.slice(0, 6));
                  setErrorMessage("");
                }}
                placeholder="Enter 6-digit OTP"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="number-pad"
                maxLength={6}
                style={[
                  styles.input,
                  errorMessage && styles.inputError,
                ]}
                editable={!isLoading}
                autoFocus
                autoComplete="one-time-code"
              />
            </View>

            {/* Error */}
            {errorMessage ? (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Verify OTP */}
            <Pressable
              onPress={handleVerifyOtp}
              disabled={isLoading}
              style={({ pressed }) => [
                styles.button,
                pressed && styles.buttonPressed,
                isLoading && styles.buttonDisabled,
              ]}
            >
              {isLoading ? (
                <ActivityIndicator
                  size="small"
                  color={COLORS.white}
                />
              ) : (
                <Text style={styles.buttonText}>
                  Verify OTP
                </Text>
              )}
            </Pressable>

            {/* Change Phone */}
            <Pressable
              onPress={handleChangePhone}
              disabled={isLoading}
              style={styles.backButton}
            >
              <Text style={styles.backButtonText}>
                Change phone number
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
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 40,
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

  phone: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: "600",
    marginTop: 4,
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
    fontSize: 18,
    letterSpacing: 4,
    textAlign: "center",
  },

  inputError: {
    borderColor: COLORS.error,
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

  backButton: {
    alignItems: "center",
    paddingVertical: 4,
  },

  backButtonText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "600",
  },
});