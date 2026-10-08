import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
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
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";
import { useTheme } from "../../hooks/useTheme";
import { updateDriverProfile } from "../../services/profile.service";
import type { DriverProfile, DriverLicenseType } from "../../types/profile";
import {
  CloseIcon,
  AlertCircleIcon,
  CalendarIcon,
  IdCardIcon,
  EditPencilIcon,
} from "./ProfileIcons";
import {
  UserIcon,
  CheckIcon,
  CheckCircleFilledIcon,
  SparklesIcon,
} from "../forms/AuthIcons";

interface EditProfileModalProps {
  visible: boolean;
  profile: DriverProfile | null;
  onClose: () => void;
  onSuccess: (updated: DriverProfile) => void;
}

interface LicenseCategoryOption {
  value: DriverLicenseType;
  label: string;
  code: string;
  emoji: string;
  description: string;
}

const AVAILABLE_LICENSE_TYPES: LicenseCategoryOption[] = [
  {
    value: "car",
    label: "Car",
    code: "LMV",
    emoji: "🚗",
    description: "Light Motor Vehicle",
  },
  {
    value: "bike",
    label: "Bike",
    code: "MCWG",
    emoji: "🏍️",
    description: "Motorcycle with Gear",
  },
  {
    value: "heavy_vehicle",
    label: "Heavy Vehicle",
    code: "HMV",
    emoji: "🚛",
    description: "Commercial / Transport",
  },
  {
    value: "three_wheeler",
    label: "Three Wheeler",
    code: "3W",
    emoji: "🛺",
    description: "Auto Rickshaw / 3W",
  },
];

/**
 * Smart date auto-formatter (YYYY-MM-DD)
 * Automatically places hyphens as the user inputs digits.
 */
const formatSmartDate = (text: string, prevText: string): string => {
  // If user is deleting, allow free deletion
  if (text.length < prevText.length) {
    return text;
  }
  const digits = text.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 4) {
    return digits;
  } else if (digits.length <= 6) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  } else {
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  }
};

/**
 * Validates date string and formats a human-friendly preview
 */
const parseDatePreview = (
  dateStr: string,
  isExpiry = false,
): { text: string; isValid: boolean; isExpired?: boolean } | null => {
  if (!dateStr || dateStr.trim().length === 0) return null;
  if (dateStr.length < 10) {
    return { text: "Complete YYYY-MM-DD", isValid: false };
  }

  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return { text: "Format must be YYYY-MM-DD", isValid: false };
  }

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);

  if (month < 1 || month > 12) {
    return { text: "Month must be 01 - 12", isValid: false };
  }
  if (day < 1 || day > 31) {
    return { text: "Day must be 01 - 31", isValid: false };
  }

  const dateObj = new Date(year, month - 1, day);
  if (
    dateObj.getFullYear() !== year ||
    dateObj.getMonth() !== month - 1 ||
    dateObj.getDate() !== day
  ) {
    return { text: "Invalid calendar date", isValid: false };
  }

  const formatted = dateObj.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  if (isExpiry) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isPast = dateObj < today;
    return {
      text: isPast ? `Expired on ${formatted}` : `Valid till ${formatted}`,
      isValid: true,
      isExpired: isPast,
    };
  }

  return { text: formatted, isValid: true };
};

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

  const [focusedField, setFocusedField] = useState<
    "name" | "dob" | "licenseNumber" | "licenseExpiry" | null
  >(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const modalScrollRef = useRef<ScrollView>(null);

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
      modalScrollRef.current?.scrollTo({ y: yOffset, animated: true });
    }, 120);
  }, []);

  // Sync state whenever profile changes or modal opens
  useEffect(() => {
    if (profile) {
      setName(profile.name || "");
      setDob(profile.date_of_birth ? profile.date_of_birth.substring(0, 10) : "");
      setLicenseNumber(profile.license_number || "");
      setLicenseExpiry(
        profile.license_expiry ? profile.license_expiry.substring(0, 10) : "",
      );
      setSelectedTypes(
        profile.license_types && profile.license_types.length > 0
          ? profile.license_types
          : ["car"],
      );
    }
    setErrorMessage(null);
    setFocusedField(null);
  }, [profile, visible]);

  // Compute live change state
  const hasChanges = useMemo(() => {
    if (!profile) return false;
    const initialName = profile.name || "";
    const initialDob = profile.date_of_birth ? profile.date_of_birth.substring(0, 10) : "";
    const initialDL = profile.license_number || "";
    const initialExp = profile.license_expiry ? profile.license_expiry.substring(0, 10) : "";
    const initialTypes = profile.license_types || ["car"];

    const typesChanged =
      selectedTypes.length !== initialTypes.length ||
      selectedTypes.some((t) => !initialTypes.includes(t));

    return (
      name.trim() !== initialName ||
      dob.trim() !== initialDob ||
      licenseNumber.trim() !== initialDL ||
      licenseExpiry.trim() !== initialExp ||
      typesChanged
    );
  }, [profile, name, dob, licenseNumber, licenseExpiry, selectedTypes]);

  // Date previews
  const dobPreview = parseDatePreview(dob, false);
  const expiryPreview = parseDatePreview(licenseExpiry, true);

  const toggleLicenseType = (type: DriverLicenseType) => {
    if (selectedTypes.includes(type)) {
      if (selectedTypes.length === 1) {
        setErrorMessage("Please keep at least one licensed vehicle category selected");
        return;
      }
      setSelectedTypes(selectedTypes.filter((t) => t !== type));
    } else {
      setSelectedTypes([...selectedTypes, type]);
    }
    setErrorMessage(null);
  };

  const handleDobChange = (text: string) => {
    setDob((prev) => formatSmartDate(text, prev));
    setErrorMessage(null);
  };

  const handleExpiryChange = (text: string) => {
    setLicenseExpiry((prev) => formatSmartDate(text, prev));
    setErrorMessage(null);
  };

  const handleLicenseNumberChange = (text: string) => {
    setLicenseNumber(text.toUpperCase());
    setErrorMessage(null);
  };

  const validate = (): boolean => {
    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMessage("Driver name cannot be empty");
      return false;
    }

    if (!/^[a-zA-Z\s.'"-]+$/.test(cleanName)) {
      setErrorMessage("Name can only contain letters, spaces, and hyphens");
      return false;
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (dob.trim()) {
      if (!dateRegex.test(dob.trim())) {
        setErrorMessage("Date of birth must be in YYYY-MM-DD format (e.g. 1995-05-15)");
        return false;
      }
      if (dobPreview && !dobPreview.isValid) {
        setErrorMessage(`Invalid date of birth: ${dobPreview.text}`);
        return false;
      }
    }

    if (licenseExpiry.trim()) {
      if (!dateRegex.test(licenseExpiry.trim())) {
        setErrorMessage("License expiry must be in YYYY-MM-DD format (e.g. 2030-12-31)");
        return false;
      }
      if (expiryPreview && !expiryPreview.isValid) {
        setErrorMessage(`Invalid license expiry: ${expiryPreview.text}`);
        return false;
      }
    }

    if (selectedTypes.length === 0) {
      setErrorMessage("Please select at least one vehicle category");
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
        "Could not save profile changes. Please check network connection.";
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
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.sheetContainer}
          >
            <TouchableWithoutFeedback onPress={() => {}}>
              <View
                style={[
                  styles.modalCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                ]}
              >
                {/* Drag Handle Bar */}
                <View style={styles.handleContainer}>
                  <View
                    style={[
                      styles.sheetHandle,
                      {
                        backgroundColor: isDark
                          ? "rgba(255, 255, 255, 0.2)"
                          : "rgba(0, 0, 0, 0.15)",
                      },
                    ]}
                  />
                </View>

                {/* Header Row */}
                <View style={styles.modalHeader}>
                  <View style={styles.headerTitleGroup}>
                    <View
                      style={[
                        styles.headerIconCircle,
                        {
                          backgroundColor: isDark
                            ? "rgba(80, 85, 247, 0.2)"
                            : theme.primaryContainer,
                        },
                      ]}
                    >
                      <EditPencilIcon color={theme.primary} size={18} />
                    </View>
                    <View style={styles.headerTextCol}>
                      <View style={styles.titleBadgeRow}>
                        <Text
                          style={[styles.modalTitle, { color: theme.textPrimary }]}
                        >
                          Edit Profile
                        </Text>
                        {hasChanges && (
                          <View
                            style={[
                              styles.unsavedPill,
                              { backgroundColor: theme.primary },
                            ]}
                          >
                            <Text
                              style={[
                                styles.unsavedPillText,
                                { color: theme.onPrimary },
                              ]}
                            >
                              MODIFIED
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.modalSubtitle,
                          { color: theme.textSecondary },
                        ]}
                      >
                        Keep your driver & license information current
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={onClose}
                    hitSlop={12}
                    style={({ pressed }) => [
                      styles.closeButton,
                      {
                        backgroundColor: isDark
                          ? theme.surfaceElevated
                          : theme.surfaceContainer,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <CloseIcon color={theme.textPrimary} size={16} />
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

                {/* Form Scroll Area */}
                <ScrollView
                  ref={modalScrollRef}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={[
                    styles.formContent,
                    {
                      paddingBottom: keyboardHeight > 0 ? keyboardHeight + 80 : 20,
                    },
                  ]}
                >
                  {/* Field: Full Name */}
                  <View style={styles.formGroup}>
                    <View style={styles.labelRow}>
                      <Text
                        style={[styles.inputLabel, { color: theme.textSecondary }]}
                      >
                        Full Name *
                      </Text>
                      <Text style={[styles.charCounter, { color: theme.textMuted }]}>
                        {name.length}/100
                      </Text>
                    </View>

                    <Pressable
                      style={[
                        styles.inputWrapper,
                        {
                          borderColor:
                            focusedField === "name"
                              ? theme.primary
                              : theme.border,
                          backgroundColor:
                            focusedField === "name"
                              ? isDark
                                ? "rgba(80, 85, 247, 0.08)"
                                : "rgba(80, 85, 247, 0.03)"
                              : isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                          borderWidth: focusedField === "name" ? 1.5 : 1,
                        },
                      ]}
                    >
                      <View style={styles.inputLeadingIcon}>
                        <UserIcon
                          color={
                            focusedField === "name"
                              ? theme.primary
                              : theme.textSecondary
                          }
                          size={18}
                        />
                      </View>
                      <TextInput
                        value={name}
                        onChangeText={setName}
                        onFocus={() => {
                          setFocusedField("name");
                          scrollToField(0);
                        }}
                        onBlur={() => setFocusedField(null)}
                        placeholder="Enter your legal full name"
                        placeholderTextColor={theme.textMuted}
                        maxLength={100}
                        style={[styles.textInput, { color: theme.textPrimary }]}
                      />
                      {name.length > 0 && focusedField === "name" && (
                        <Pressable
                          onPress={() => setName("")}
                          hitSlop={8}
                          style={styles.clearBtn}
                        >
                          <CloseIcon color={theme.textMuted} size={14} />
                        </Pressable>
                      )}
                    </Pressable>
                  </View>

                  {/* Field: Date of Birth */}
                  <View style={styles.formGroup}>
                    <View style={styles.labelRow}>
                      <Text
                        style={[styles.inputLabel, { color: theme.textSecondary }]}
                      >
                        Date of Birth
                      </Text>
                      <View
                        style={[
                          styles.formatPill,
                          {
                            backgroundColor: isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.formatPillText,
                            { color: theme.textSecondary },
                          ]}
                        >
                          YYYY-MM-DD
                        </Text>
                      </View>
                    </View>

                    <Pressable
                      style={[
                        styles.inputWrapper,
                        {
                          borderColor:
                            focusedField === "dob"
                              ? theme.primary
                              : theme.border,
                          backgroundColor:
                            focusedField === "dob"
                              ? isDark
                                ? "rgba(80, 85, 247, 0.08)"
                                : "rgba(80, 85, 247, 0.03)"
                              : isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                          borderWidth: focusedField === "dob" ? 1.5 : 1,
                        },
                      ]}
                    >
                      <View style={styles.inputLeadingIcon}>
                        <CalendarIcon
                          color={
                            focusedField === "dob"
                              ? theme.primary
                              : theme.textSecondary
                          }
                          size={18}
                        />
                      </View>
                      <TextInput
                        value={dob}
                        onChangeText={handleDobChange}
                        onFocus={() => {
                          setFocusedField("dob");
                          scrollToField(60);
                        }}
                        onBlur={() => setFocusedField(null)}
                        placeholder="YYYY-MM-DD (e.g. 1995-05-15)"
                        placeholderTextColor={theme.textMuted}
                        keyboardType="numbers-and-punctuation"
                        maxLength={10}
                        style={[styles.textInput, { color: theme.textPrimary }]}
                      />
                      {dob.length > 0 && focusedField === "dob" && (
                        <Pressable
                          onPress={() => setDob("")}
                          hitSlop={8}
                          style={styles.clearBtn}
                        >
                          <CloseIcon color={theme.textMuted} size={14} />
                        </Pressable>
                      )}
                    </Pressable>

                    {/* Instant Date Preview */}
                    {dobPreview && (
                      <View style={styles.previewContainer}>
                        <View
                          style={[
                            styles.previewBadge,
                            {
                              backgroundColor: dobPreview.isValid
                                ? isDark
                                  ? "rgba(5, 150, 105, 0.15)"
                                  : "rgba(5, 150, 105, 0.1)"
                                : isDark
                                ? "rgba(251, 191, 36, 0.15)"
                                : "rgba(251, 191, 36, 0.1)",
                              borderColor: dobPreview.isValid
                                ? theme.tertiary
                                : theme.warning,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.previewText,
                              {
                                color: dobPreview.isValid
                                  ? theme.tertiary
                                  : theme.warning,
                              },
                            ]}
                          >
                            {dobPreview.isValid ? "✓ " : "• "}
                            {dobPreview.text}
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>

                  {/* Field: License Number */}
                  <View style={styles.formGroup}>
                    <View style={styles.labelRow}>
                      <Text
                        style={[styles.inputLabel, { color: theme.textSecondary }]}
                      >
                        Driving License Number
                      </Text>
                      <View
                        style={[
                          styles.formatPill,
                          {
                            backgroundColor: isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.formatPillText,
                            { color: theme.textSecondary },
                          ]}
                        >
                          e.g. DL-1420110012345
                        </Text>
                      </View>
                    </View>

                    <Pressable
                      style={[
                        styles.inputWrapper,
                        {
                          borderColor:
                            focusedField === "licenseNumber"
                              ? theme.primary
                              : theme.border,
                          backgroundColor:
                            focusedField === "licenseNumber"
                              ? isDark
                                ? "rgba(80, 85, 247, 0.08)"
                                : "rgba(80, 85, 247, 0.03)"
                              : isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                          borderWidth: focusedField === "licenseNumber" ? 1.5 : 1,
                        },
                      ]}
                    >
                      <View style={styles.inputLeadingIcon}>
                        <IdCardIcon
                          color={
                            focusedField === "licenseNumber"
                              ? theme.primary
                              : theme.textSecondary
                          }
                          size={18}
                        />
                      </View>
                      <TextInput
                        value={licenseNumber}
                        onChangeText={handleLicenseNumberChange}
                        onFocus={() => {
                          setFocusedField("licenseNumber");
                          scrollToField(140);
                        }}
                        onBlur={() => setFocusedField(null)}
                        placeholder="e.g. DL-1420110012345"
                        placeholderTextColor={theme.textMuted}
                        autoCapitalize="characters"
                        maxLength={40}
                        style={[
                          styles.textInput,
                          styles.uppercaseInput,
                          { color: theme.textPrimary },
                        ]}
                      />
                      {licenseNumber.length > 0 &&
                        focusedField === "licenseNumber" && (
                          <Pressable
                            onPress={() => setLicenseNumber("")}
                            hitSlop={8}
                            style={styles.clearBtn}
                          >
                            <CloseIcon color={theme.textMuted} size={14} />
                          </Pressable>
                        )}
                    </Pressable>
                  </View>

                  {/* Field: License Expiry */}
                  <View style={styles.formGroup}>
                    <View style={styles.labelRow}>
                      <Text
                        style={[styles.inputLabel, { color: theme.textSecondary }]}
                      >
                        License Expiry Date
                      </Text>
                      <View
                        style={[
                          styles.formatPill,
                          {
                            backgroundColor: isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.formatPillText,
                            { color: theme.textSecondary },
                          ]}
                        >
                          YYYY-MM-DD
                        </Text>
                      </View>
                    </View>

                    <Pressable
                      style={[
                        styles.inputWrapper,
                        {
                          borderColor:
                            focusedField === "licenseExpiry"
                              ? theme.primary
                              : theme.border,
                          backgroundColor:
                            focusedField === "licenseExpiry"
                              ? isDark
                                ? "rgba(80, 85, 247, 0.08)"
                                : "rgba(80, 85, 247, 0.03)"
                              : isDark
                              ? theme.surfaceElevated
                              : theme.surfaceContainer,
                          borderWidth: focusedField === "licenseExpiry" ? 1.5 : 1,
                        },
                      ]}
                    >
                      <View style={styles.inputLeadingIcon}>
                        <CalendarIcon
                          color={
                            focusedField === "licenseExpiry"
                              ? theme.primary
                              : theme.textSecondary
                          }
                          size={18}
                        />
                      </View>
                      <TextInput
                        value={licenseExpiry}
                        onChangeText={handleExpiryChange}
                        onFocus={() => {
                          setFocusedField("licenseExpiry");
                          scrollToField(220);
                        }}
                        onBlur={() => setFocusedField(null)}
                        placeholder="YYYY-MM-DD (e.g. 2030-12-31)"
                        placeholderTextColor={theme.textMuted}
                        keyboardType="numbers-and-punctuation"
                        maxLength={10}
                        style={[styles.textInput, { color: theme.textPrimary }]}
                      />
                      {licenseExpiry.length > 0 &&
                        focusedField === "licenseExpiry" && (
                          <Pressable
                            onPress={() => setLicenseExpiry("")}
                            hitSlop={8}
                            style={styles.clearBtn}
                          >
                            <CloseIcon color={theme.textMuted} size={14} />
                          </Pressable>
                        )}
                    </Pressable>

                    {/* Instant Expiry Preview */}
                    {expiryPreview && (
                      <View style={styles.previewContainer}>
                        <View
                          style={[
                            styles.previewBadge,
                            {
                              backgroundColor: expiryPreview.isExpired
                                ? isDark
                                  ? "rgba(239, 68, 68, 0.15)"
                                  : "rgba(239, 68, 68, 0.1)"
                                : expiryPreview.isValid
                                ? isDark
                                  ? "rgba(5, 150, 105, 0.15)"
                                  : "rgba(5, 150, 105, 0.1)"
                                : isDark
                                ? "rgba(251, 191, 36, 0.15)"
                                : "rgba(251, 191, 36, 0.1)",
                              borderColor: expiryPreview.isExpired
                                ? theme.error
                                : expiryPreview.isValid
                                ? theme.tertiary
                                : theme.warning,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.previewText,
                              {
                                color: expiryPreview.isExpired
                                  ? theme.error
                                  : expiryPreview.isValid
                                  ? theme.tertiary
                                  : theme.warning,
                              },
                            ]}
                          >
                            {expiryPreview.isExpired
                              ? "⚠️ "
                              : expiryPreview.isValid
                              ? "✓ "
                              : "• "}
                            {expiryPreview.text}
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>

                  {/* Field: Licensed Vehicle Categories */}
                  <View style={styles.formGroup}>
                    <View style={styles.labelRow}>
                      <Text
                        style={[styles.inputLabel, { color: theme.textSecondary }]}
                      >
                        Licensed Vehicle Categories *
                      </Text>
                      <View
                        style={[
                          styles.counterBadge,
                          {
                            backgroundColor: isDark
                              ? "rgba(80, 85, 247, 0.2)"
                              : theme.primaryContainer,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.counterBadgeText,
                            { color: theme.primary },
                          ]}
                        >
                          {selectedTypes.length} of {AVAILABLE_LICENSE_TYPES.length} Selected
                        </Text>
                      </View>
                    </View>

                    {/* 2x2 Interactive Category Cards */}
                    <View style={styles.categoryGrid}>
                      {AVAILABLE_LICENSE_TYPES.map((cat) => {
                        const isSelected = selectedTypes.includes(cat.value);

                        return (
                          <Pressable
                            key={cat.value}
                            onPress={() => toggleLicenseType(cat.value)}
                            style={({ pressed }) => [
                              styles.categoryCard,
                              {
                                borderColor: isSelected
                                  ? theme.primary
                                  : theme.border,
                                backgroundColor: isSelected
                                  ? isDark
                                    ? "rgba(80, 85, 247, 0.18)"
                                    : "rgba(80, 85, 247, 0.08)"
                                  : isDark
                                  ? theme.surfaceElevated
                                  : theme.surfaceContainer,
                                borderWidth: isSelected ? 1.8 : 1,
                                transform: [{ scale: pressed ? 0.97 : 1 }],
                              },
                            ]}
                          >
                            <View style={styles.categoryTopRow}>
                              <Text style={styles.categoryEmoji}>{cat.emoji}</Text>
                              <View
                                style={[
                                  styles.codeBadge,
                                  {
                                    backgroundColor: isSelected
                                      ? theme.primary
                                      : isDark
                                      ? "rgba(255, 255, 255, 0.08)"
                                      : "rgba(0, 0, 0, 0.06)",
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.codeBadgeText,
                                    {
                                      color: isSelected
                                        ? theme.onPrimary
                                        : theme.textSecondary,
                                    },
                                  ]}
                                >
                                  {cat.code}
                                </Text>
                              </View>
                            </View>

                            <View style={styles.categoryBottomRow}>
                              <View style={styles.categoryTextCol}>
                                <Text
                                  style={[
                                    styles.categoryTitle,
                                    {
                                      color: isSelected
                                        ? theme.primary
                                        : theme.textPrimary,
                                      fontWeight: isSelected ? "700" : "600",
                                    },
                                  ]}
                                >
                                  {cat.label}
                                </Text>
                                <Text
                                  style={[
                                    styles.categorySub,
                                    { color: theme.textSecondary },
                                  ]}
                                >
                                  {cat.description}
                                </Text>
                              </View>

                              {/* Interactive check indicator */}
                              <View
                                style={[
                                  styles.checkboxCircle,
                                  {
                                    backgroundColor: isSelected
                                      ? theme.primary
                                      : "transparent",
                                    borderColor: isSelected
                                      ? theme.primary
                                      : theme.border,
                                  },
                                ]}
                              >
                                {isSelected && (
                                  <CheckIcon color={theme.onPrimary} size={11} />
                                )}
                              </View>
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </ScrollView>

                {/* Footer Action Buttons */}
                <View
                  style={[
                    styles.buttonRow,
                    {
                      borderTopColor: theme.border,
                    },
                  ]}
                >
                  <Pressable
                    onPress={onClose}
                    disabled={saving}
                    style={({ pressed }) => [
                      styles.cancelBtn,
                      {
                        borderColor: theme.border,
                        backgroundColor: isDark
                          ? theme.surfaceElevated
                          : theme.surfaceContainer,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.cancelBtnText,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Cancel
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleSave}
                    disabled={saving}
                    style={({ pressed }) => [
                      styles.saveBtn,
                      {
                        backgroundColor: theme.primary,
                        opacity: saving ? 0.7 : pressed ? 0.88 : 1,
                        transform: [{ scale: pressed ? 0.98 : 1 }],
                      },
                    ]}
                  >
                    {saving ? (
                      <View style={styles.savingRow}>
                        <ActivityIndicator
                          color={theme.onPrimary}
                          size="small"
                        />
                        <Text
                          style={[
                            styles.saveBtnText,
                            { color: theme.onPrimary, marginLeft: 8 },
                          ]}
                        >
                          Saving...
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.saveBtnContent}>
                        <CheckIcon color={theme.onPrimary} size={16} />
                        <Text
                          style={[
                            styles.saveBtnText,
                            { color: theme.onPrimary, marginLeft: 6 },
                          ]}
                        >
                          Save Changes
                        </Text>
                      </View>
                    )}
                  </Pressable>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },
  sheetContainer: {
    width: "100%",
  },
  modalCard: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderWidth: 1,
    maxHeight: "90%",
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === "ios" ? 36 : 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 12,
  },
  handleContainer: {
    alignItems: "center",
    paddingVertical: 6,
    marginBottom: 8,
  },
  sheetHandle: {
    width: 44,
    height: 5,
    borderRadius: 3,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  headerTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  headerIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextCol: {
    flex: 1,
  },
  titleBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  unsavedPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  unsavedPillText: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  modalSubtitle: {
    fontSize: 12,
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
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "700",
  },
  charCounter: {
    fontSize: 11,
    fontWeight: "500",
  },
  formatPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  formatPillText: {
    fontSize: 10,
    fontWeight: "600",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    height: 50,
    borderRadius: 14,
    paddingHorizontal: 14,
    gap: 10,
  },
  inputLeadingIcon: {
    width: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  textInput: {
    flex: 1,
    height: "100%",
    fontSize: 15,
    fontWeight: "500",
  },
  uppercaseInput: {
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  previewContainer: {
    marginTop: 6,
    alignItems: "flex-start",
  },
  previewBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  previewText: {
    fontSize: 11,
    fontWeight: "700",
  },
  counterBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  counterBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 4,
  },
  categoryCard: {
    width: "48%",
    borderRadius: 16,
    padding: 12,
    justifyContent: "space-between",
  },
  categoryTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  categoryEmoji: {
    fontSize: 22,
  },
  codeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  codeBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  categoryBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  categoryTextCol: {
    flex: 1,
    marginRight: 6,
  },
  categoryTitle: {
    fontSize: 14,
    marginBottom: 2,
  },
  categorySub: {
    fontSize: 10,
    lineHeight: 13,
  },
  checkboxCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  cancelBtn: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
  saveBtn: {
    flex: 1.8,
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  saveBtnContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  savingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
