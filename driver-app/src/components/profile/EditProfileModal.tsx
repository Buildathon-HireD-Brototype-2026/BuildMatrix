import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useTheme } from "../../hooks/useTheme";
import { updateDriverProfile } from "../../services/profile.service";
import type { DriverProfile, DriverLicenseType } from "../../types/profile";
import { CloseIcon, AlertCircleIcon } from "./ProfileIcons";
import { CheckIcon } from "../forms/AuthIcons";

interface EditProfileModalProps {
  visible: boolean;
  profile: DriverProfile | null;
  onClose: () => void;
  onSuccess: (updated: DriverProfile) => void;
}

const AVAILABLE_LICENSE_TYPES: Array<{
  value: DriverLicenseType;
  label: string;
  emoji: string;
}> = [
  { value: "car", label: "Car (LMV)", emoji: "🚗" },
  { value: "bike", label: "Bike (MCWG)", emoji: "🏍️" },
  { value: "heavy_vehicle", label: "Heavy Vehicle (HMV)", emoji: "🚛" },
  { value: "three_wheeler", label: "Three Wheeler (3W)", emoji: "🛺" },
];

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  visible,
  profile,
  onClose,
  onSuccess,
}) => {
  const { theme, isDark } = useTheme();

  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseExpiry, setLicenseExpiry] = useState("");
  const [selectedTypes, setSelectedTypes] = useState<DriverLicenseType[]>(["car"]);

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync state whenever profile changes or modal opens
  useEffect(() => {
    if (profile) {
      setName(profile.name || "");
      setDob(profile.date_of_birth ? profile.date_of_birth.substring(0, 10) : "");
      setLicenseNumber(profile.license_number || "");
      setLicenseExpiry(
        profile.license_expiry ? profile.license_expiry.substring(0, 10) : ""
      );
      setSelectedTypes(
        profile.license_types && profile.license_types.length > 0
          ? profile.license_types
          : ["car"]
      );
    }
    setErrorMessage(null);
  }, [profile, visible]);

  const toggleLicenseType = (type: DriverLicenseType) => {
    if (selectedTypes.includes(type)) {
      if (selectedTypes.length === 1) {
        setErrorMessage("At least one vehicle category must be selected");
        return;
      }
      setSelectedTypes(selectedTypes.filter((t) => t !== type));
    } else {
      setSelectedTypes([...selectedTypes, type]);
    }
    setErrorMessage(null);
  };

  const validate = (): boolean => {
    if (!name.trim()) {
      setErrorMessage("Driver name cannot be empty");
      return false;
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (dob.trim() && !dateRegex.test(dob.trim())) {
      setErrorMessage("Date of birth must be in YYYY-MM-DD format (e.g. 1992-05-15)");
      return false;
    }

    if (licenseExpiry.trim() && !dateRegex.test(licenseExpiry.trim())) {
      setErrorMessage("License expiry must be in YYYY-MM-DD format (e.g. 2030-12-31)");
      return false;
    }

    if (selectedTypes.length === 0) {
      setErrorMessage("Please select at least one license category");
      return false;
    }

    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;

    setSaving(true);
    setErrorMessage(null);

    try {
      const response = await updateDriverProfile({
        name: name.trim(),
        date_of_birth: dob.trim() || undefined,
        license_number: licenseNumber.trim() || undefined,
        license_expiry: licenseExpiry.trim() || undefined,
        license_types: selectedTypes,
      });

      if (response && response.data) {
        onSuccess(response.data);
        onClose();
      } else {
        setErrorMessage("Failed to update profile. Please try again.");
      }
    } catch (err: any) {
      const apiMsg =
        err?.response?.data?.message ||
        err?.response?.data?.error?.message ||
        "Could not save profile changes. Please try again.";
      setErrorMessage(typeof apiMsg === "string" ? apiMsg : JSON.stringify(apiMsg));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.modalCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.modalHeader}>
            <View>
              <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                Edit Driver Profile
              </Text>
              <Text style={[styles.modalSubtitle, { color: theme.textSecondary }]}>
                Update your driver and license information
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={[
                styles.closeButton,
                {
                  backgroundColor: isDark
                    ? theme.surfaceElevated
                    : theme.surfaceContainer,
                },
              ]}
            >
              <CloseIcon color={theme.textPrimary} size={18} />
            </Pressable>
          </View>

          {/* Error Banner */}
          {errorMessage ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: isDark
                    ? "rgba(255, 180, 171, 0.12)"
                    : theme.errorLight,
                  borderColor: theme.error,
                },
              ]}
            >
              <AlertCircleIcon color={theme.error} size={16} />
              <Text style={[styles.errorBannerText, { color: theme.error }]}>
                {errorMessage}
              </Text>
            </View>
          ) : null}

          {/* Form Scroll View */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.formContent}
          >
            {/* Field: Full Name */}
            <View style={styles.formGroup}>
              <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                Full Name *
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Verified Driver"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  {
                    color: theme.textPrimary,
                    borderColor: theme.border,
                    backgroundColor: isDark
                      ? theme.surfaceElevated
                      : theme.surfaceContainer,
                  },
                ]}
              />
            </View>

            {/* Field: Date of Birth */}
            <View style={styles.formGroup}>
              <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                Date of Birth (YYYY-MM-DD)
              </Text>
              <TextInput
                value={dob}
                onChangeText={setDob}
                placeholder="YYYY-MM-DD (e.g. 1992-05-15)"
                placeholderTextColor={theme.textMuted}
                maxLength={10}
                style={[
                  styles.input,
                  {
                    color: theme.textPrimary,
                    borderColor: theme.border,
                    backgroundColor: isDark
                      ? theme.surfaceElevated
                      : theme.surfaceContainer,
                  },
                ]}
              />
            </View>

            {/* Field: License Number */}
            <View style={styles.formGroup}>
              <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                Driving License Number
              </Text>
              <TextInput
                value={licenseNumber}
                onChangeText={setLicenseNumber}
                placeholder="e.g. DL-1420110012345"
                placeholderTextColor={theme.textMuted}
                autoCapitalize="characters"
                style={[
                  styles.input,
                  {
                    color: theme.textPrimary,
                    borderColor: theme.border,
                    backgroundColor: isDark
                      ? theme.surfaceElevated
                      : theme.surfaceContainer,
                  },
                ]}
              />
            </View>

            {/* Field: License Expiry */}
            <View style={styles.formGroup}>
              <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                License Expiry Date (YYYY-MM-DD)
              </Text>
              <TextInput
                value={licenseExpiry}
                onChangeText={setLicenseExpiry}
                placeholder="YYYY-MM-DD (e.g. 2030-12-31)"
                placeholderTextColor={theme.textMuted}
                maxLength={10}
                style={[
                  styles.input,
                  {
                    color: theme.textPrimary,
                    borderColor: theme.border,
                    backgroundColor: isDark
                      ? theme.surfaceElevated
                      : theme.surfaceContainer,
                  },
                ]}
              />
            </View>

            {/* Field: License Categories */}
            <View style={styles.formGroup}>
              <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                Licensed Vehicle Categories
              </Text>
              <View style={styles.pillContainer}>
                {AVAILABLE_LICENSE_TYPES.map((item) => {
                  const isSelected = selectedTypes.includes(item.value);
                  return (
                    <Pressable
                      key={item.value}
                      onPress={() => toggleLicenseType(item.value)}
                      style={[
                        styles.licensePill,
                        {
                          borderColor: isSelected ? theme.primary : theme.border,
                          backgroundColor: isSelected
                            ? isDark
                              ? "rgba(80, 85, 247, 0.2)"
                              : theme.primaryContainer
                            : isDark
                            ? theme.surfaceElevated
                            : theme.surfaceContainer,
                        },
                      ]}
                    >
                      <Text style={styles.pillEmoji}>{item.emoji}</Text>
                      <Text
                        style={[
                          styles.pillLabel,
                          {
                            color: isSelected ? theme.primary : theme.textPrimary,
                            fontWeight: isSelected ? "700" : "500",
                          },
                        ]}
                      >
                        {item.label}
                      </Text>
                      {isSelected && (
                        <CheckIcon color={theme.primary} size={14} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.buttonRow}>
            <Pressable
              onPress={onClose}
              disabled={saving}
              style={[
                styles.cancelBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: isDark
                    ? theme.surfaceElevated
                    : theme.surfaceContainer,
                },
              ]}
            >
              <Text style={[styles.cancelBtnText, { color: theme.textSecondary }]}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              onPress={handleSave}
              disabled={saving}
              style={[
                styles.saveBtn,
                { backgroundColor: theme.primary },
                saving && { opacity: 0.7 },
              ]}
            >
              {saving ? (
                <ActivityIndicator color={theme.onPrimary} size="small" />
              ) : (
                <Text style={[styles.saveBtnText, { color: theme.onPrimary }]}>
                  Save Changes
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    justifyContent: "flex-end",
  },
  modalCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    maxHeight: "88%",
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === "ios" ? 36 : 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  modalSubtitle: {
    fontSize: 13,
    fontWeight: "500",
    marginTop: 2,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
  formContent: {
    paddingBottom: 16,
  },
  formGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6,
  },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: "500",
  },
  pillContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  licensePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  pillEmoji: {
    fontSize: 14,
  },
  pillLabel: {
    fontSize: 13,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
  saveBtn: {
    flex: 1.6,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
