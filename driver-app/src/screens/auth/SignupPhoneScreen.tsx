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

import { COLORS } from "../../constants/colors";
import { sendDriverOtp } from "../../services/signup.service";
import { useSignupStore } from "../../store/signup.store";

export default function SignupPhoneScreen() {
  const [phone, setPhone] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const setSignupPhone = useSignupStore(
    (state) => state.setPhone,
  );

  const setPhoneVerified = useSignupStore(
    (state) => state.setPhoneVerified,
  );

  const handleSendOtp = async () => {
    const trimmedPhone = phone.trim();

    setErrorMessage("");

    if (!/^\d{10}$/.test(trimmedPhone)) {
      setErrorMessage(
        "Please enter a valid 10-digit phone number.",
      );
      return;
    }

    try {
      setIsLoading(true);

      await sendDriverOtp({
        phone: trimmedPhone,
      });

      // Store the phone for the remaining signup flow.
      setSignupPhone(trimmedPhone);

      // A new OTP means the phone must be verified again.
      setPhoneVerified(false);

      router.push("/signup-otp");
    } catch (error) {
      console.error("Send OTP error:", error);

      setErrorMessage(
        "Unable to send OTP. Please try again.",
      );
    } finally {
      setIsLoading(false);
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
          {/* Branding */}
          <View style={styles.brandContainer}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>H</Text>
            </View>

            <Text style={styles.brandName}>HireD</Text>
          </View>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Create Driver</Text>

            <Text style={styles.title}>Account</Text>

            <Text style={styles.subtitle}>
              Enter your phone number to get started.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>Phone Number</Text>

              <View style={styles.phoneContainer}>
                <Text style={styles.countryCode}>+91</Text>

                <TextInput
                  value={phone}
                  onChangeText={(value) => {
                    const digitsOnly = value.replace(
                      /\D/g,
                      "",
                    );

                    setPhone(digitsOnly.slice(0, 10));
                    setErrorMessage("");
                  }}
                  placeholder="XXXXX XXXXX"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="phone-pad"
                  maxLength={10}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.phoneInput}
                  editable={!isLoading}
                />
              </View>
            </View>

            {/* Error */}
            {errorMessage ? (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Send OTP */}
            <Pressable
              onPress={handleSendOtp}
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
                  Send OTP
                </Text>
              )}
            </Pressable>
          </View>

          {/* Login */}
          <View style={styles.loginContainer}>
            <Text style={styles.loginText}>
              Already have an account?
            </Text>

            <Pressable
              onPress={() => router.replace("/login")}
              disabled={isLoading}
            >
              <Text style={styles.loginLink}>
                Login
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
    lineHeight: 34,
  },

  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10,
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

  phoneContainer: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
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
    color: COLORS.textPrimary,
    fontSize: 16,
    paddingRight: 16,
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

  loginContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
    marginTop: 28,
  },

  loginText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },

  loginLink: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },
});