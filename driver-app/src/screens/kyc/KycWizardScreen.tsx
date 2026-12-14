import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  Image,
  Modal,
  StatusBar as RNStatusBar,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useDriverKycQuery } from "../../hooks/queries/useDriverQueries";
import { useTheme } from "../../hooks/useTheme";
import { useAuthStore } from "../../store/auth.store";
import {
  saveKycPersonal,
  saveKycDocument,
  saveKycNominee,
  submitKyc,
} from "../../services/kyc.service";
import { useKycStore } from "../../store/kyc.store";
import type { KycState, KycDocumentItem } from "../../types/kyc";
import {
  CameraIcon,
  FileTextIcon,
  PoliceBadgeIcon,
  NomineeIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ChevronRightIcon,
  InfoCircleIcon,
  ChevronDownIcon,
  SearchIcon,
  MapPinIcon,
  XCloseIcon,
  EyeIcon,
} from "../../components/kyc/KycIcons";
import {
  UserIcon,
  PhoneIcon,
  MailIcon,
  LockIcon,
  ArrowLeftIcon,
} from "../../components/forms/AuthIcons";
import { CalendarIcon } from "../../components/profile/ProfileIcons";
import { DocumentUploadSlot } from "../../components/kyc/DocumentUploadSlot";
import { SelfieCaptureView } from "../../components/kyc/SelfieCaptureView";
import { FullScreenImageModal } from "../../components/kyc/FullScreenImageModal";
import {
  INDIA_STATES_DATA,
  POPULAR_INDIAN_STATES,
  getDistrictsForState,
  isValidIndianPincode,
} from "../../constants/indiaLocations";
import {
  formatToIndianDate,
  parseIndianDateToIso,
  maskIndianDateInput,
  validateDateAndAge,
  parseStoredAddress,
} from "../../utils/indianFormatters";
import { lookupPincodeHybrid } from "../../services/pincode.service";

type WizardScreenMode = "overview" | "step1" | "step2" | "step3" | "step4" | "step5" | "success";
type Step3SubStep = 1 | 2 | 3 | 4; // 1: DL, 2: Aadhaar/Voter, 3: PAN, 4: PCC

export default function KycWizardScreen() {
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const authUser = useAuthStore((state) => state.user);
  const insets = useSafeAreaInsets();

  const topInset = Platform.OS === "android"
    ? Math.max(insets.top, RNStatusBar.currentHeight || 28)
    : insets.top;

  const [kycData, setKycData] = useState<KycState | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [currentMode, setCurrentMode] = useState<WizardScreenMode>("overview");
  const [step3Sub, setStep3Sub] = useState<Step3SubStep>(1);

  // Step 1 State: Personal
  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [dobIndian, setDobIndian] = useState<string>("");
  const [gender, setGender] = useState<"male" | "female" | "other">("male");

  // Location Fields: PIN Code First + Hybrid State & District & City
  const [pincode, setPincode] = useState<string>("");
  const [selectedState, setSelectedState] = useState<string>("");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("");
  const [selectedCity, setSelectedCity] = useState<string>("");
  const [availableCities, setAvailableCities] = useState<string[]>([]);

  // PIN Code Auto-Detection State
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(false);
  const [locationLookupError, setLocationLookupError] = useState<string | null>(null);
  const [pincodeVerified, setPincodeVerified] = useState<boolean>(false);

  // Modals for State, District & City selection (fallback / manual override)
  const [isStateModalVisible, setIsStateModalVisible] = useState<boolean>(false);
  const [isDistrictModalVisible, setIsDistrictModalVisible] = useState<boolean>(false);
  const [isCityModalVisible, setIsCityModalVisible] = useState<boolean>(false);
  const [stateSearch, setStateSearch] = useState<string>("");
  const [districtSearch, setDistrictSearch] = useState<string>("");
  const [citySearch, setCitySearch] = useState<string>("");

  const [isSavingPersonal, setIsSavingPersonal] = useState<boolean>(false);

  // Hybrid PIN Code change handler
  const handlePincodeChange = async (val: string) => {
    const digits = val.replace(/\D/g, "").slice(0, 6);
    setPincode(digits);

    if (digits.length === 6) {
      setIsDetectingLocation(true);
      setLocationLookupError(null);
      try {
        const result = await lookupPincodeHybrid(digits);
        if (result && result.state) {
          setSelectedState(result.state);
          if (result.district) {
            setSelectedDistrict(result.district);
          }
          if (result.localities && result.localities.length > 0) {
            setAvailableCities(result.localities);
            setSelectedCity(result.localities[0]);
          } else {
            const fallbackCities = result.district ? [result.district] : [];
            setAvailableCities(fallbackCities);
            setSelectedCity(result.district || "");
          }
          setPincodeVerified(true);
        } else {
          setPincodeVerified(false);
          setLocationLookupError("Could not auto-detect location. Please pick State, District & City manually below.");
        }
      } catch {
        setPincodeVerified(false);
        setLocationLookupError("Could not auto-detect location. Please pick State, District & City manually below.");
      } finally {
        setIsDetectingLocation(false);
      }
    } else {
      setPincodeVerified(false);
      setLocationLookupError(null);
      setAvailableCities([]);
      setSelectedCity("");
    }
  };

  // Step 2 State: Selfie
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);

  // Step 3 State: 4 Documents
  // 3.1 DL
  const [dlFrontUrl, setDlFrontUrl] = useState<string | null>(null);
  const [dlBackUrl, setDlBackUrl] = useState<string | null>(null);
  const [dlNumber, setDlNumber] = useState<string>("");
  const [dlExpiry, setDlExpiry] = useState<string>("");
  const [dlCategories, setDlCategories] = useState<string[]>(["car"]);

  // 3.2 Identity Card (Aadhaar / Voter)
  const [idSubType, setIdSubType] = useState<"aadhaar" | "voter_id">("aadhaar");
  const [idFrontUrl, setIdFrontUrl] = useState<string | null>(null);
  const [idBackUrl, setIdBackUrl] = useState<string | null>(null);
  const [idNumber, setIdNumber] = useState<string>("");

  // 3.3 PAN Card
  const [panFrontUrl, setPanFrontUrl] = useState<string | null>(null);
  const [panNumber, setPanNumber] = useState<string>("");

  // 3.4 Police Clearance Certificate (Strictly required)
  const [pccFrontUrl, setPccFrontUrl] = useState<string | null>(null);
  const [pccNumber, setPccNumber] = useState<string>("");
  const [pccIssueDate, setPccIssueDate] = useState<string>("");

  // Step 4 State: Nominee & Emergency Contact
  const [nomineeName, setNomineeName] = useState<string>("");
  const [nomineeRelationship, setNomineeRelationship] = useState<string>("Spouse");
  const [nomineeDob, setNomineeDob] = useState<string>("");
  const [nomineePhone, setNomineePhone] = useState<string>("");
  const [nomineeIdUrl, setNomineeIdUrl] = useState<string | null>(null);

  // Local preview URIs for instant visual review in Step 5
  const [selfieLocalUri, setSelfieLocalUri] = useState<string | null>(null);
  const [dlFrontLocalUri, setDlFrontLocalUri] = useState<string | null>(null);
  const [dlBackLocalUri, setDlBackLocalUri] = useState<string | null>(null);
  const [idFrontLocalUri, setIdFrontLocalUri] = useState<string | null>(null);
  const [idBackLocalUri, setIdBackLocalUri] = useState<string | null>(null);
  const [panFrontLocalUri, setPanFrontLocalUri] = useState<string | null>(null);
  const [pccFrontLocalUri, setPccFrontLocalUri] = useState<string | null>(null);
  const [nomineeIdLocalUri, setNomineeIdLocalUri] = useState<string | null>(null);

  // Full Screen Preview Modal State
  const [fullscreenImage, setFullscreenImage] = useState<{ uri: string; title: string } | null>(null);

  // Step 5 State
  const [declarationAgreed, setDeclarationAgreed] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Helper to find existing document in kycData
  const getDoc = (type: string): KycDocumentItem | undefined => {
    return kycData?.documents?.find((d) => d.document_type === type);
  };

  const { data: serverKyc, isLoading: isQueryLoading, refetch: refetchKyc } = useDriverKycQuery();

  const loadKyc = useCallback(() => {
    refetchKyc();
  }, [refetchKyc]);

  useEffect(() => {
    if (serverKyc) {
      const d = serverKyc;
      setKycData(d);
      useKycStore.getState().setKycState(d);

      // Populate fields
      const currentUser = useAuthStore.getState().user;
      setName(d.name || currentUser?.name || "");
      setEmail(d.email || currentUser?.email || "");
      setPhone(d.phone || currentUser?.phone || "");
      setGender((d.gender as any) || "male");

      if (d.date_of_birth) {
        setDobIndian(formatToIndianDate(d.date_of_birth));
      }

      if (d.address) {
        const parsed = parseStoredAddress(d.address);
        if (parsed.state) setSelectedState(parsed.state);
        if (parsed.district) setSelectedDistrict(parsed.district);
        if (parsed.city) setSelectedCity(parsed.city);
        if (parsed.pincode) {
          setPincode(parsed.pincode);
          setPincodeVerified(true);
          lookupPincodeHybrid(parsed.pincode).then((res) => {
            if (res?.localities && res.localities.length > 0) {
              setAvailableCities(res.localities);
            }
          }).catch(() => {});
        }
      }

      // Selfie
      setSelfieUrl(d.selfie_url || null);

      // Documents
      const dl = d.documents?.find((doc: KycDocumentItem) => doc.document_type === "driving_licence");
      if (dl) {
        setDlFrontUrl(dl.document_url || null);
        setDlBackUrl(dl.back_document_url || null);
        setDlNumber(dl.document_number || "");
        setDlExpiry(dl.expiry_date ? formatToIndianDate(dl.expiry_date) : "");
        if ((dl as any).license_types && (dl as any).license_types.length > 0) {
          setDlCategories((dl as any).license_types);
        }
      }

      const idCard = d.documents?.find((doc: KycDocumentItem) => doc.document_type === "identity_card");
      if (idCard) {
        setIdFrontUrl(idCard.document_url || null);
        setIdBackUrl(idCard.back_document_url || null);
        setIdNumber(idCard.document_number || "");
        if ((idCard as any).document_sub_type) {
          setIdSubType((idCard as any).document_sub_type);
        }
      }

      const pan = d.documents?.find((doc: KycDocumentItem) => doc.document_type === "pan_card");
      if (pan) {
        setPanFrontUrl(pan.document_url || null);
        setPanNumber(pan.document_number || "");
      }

      const pcc = d.documents?.find((doc: KycDocumentItem) => doc.document_type === "police_clearance");
      if (pcc) {
        setPccFrontUrl(pcc.document_url || null);
        setPccNumber(pcc.document_number || "");
        setPccIssueDate(pcc.issue_date ? formatToIndianDate(pcc.issue_date) : "");
      }

      // Nominee
      setNomineeName(d.nominee_name || "");
      setNomineeRelationship(d.nominee_relationship || (d as any).nominee_relation || "Spouse");
      setNomineeDob(d.nominee_dob ? formatToIndianDate(d.nominee_dob) : "");
      setNomineePhone(d.nominee_phone || (d as any).nomineePhone || "");
      setNomineeIdUrl(d.nominee_id_url || null);
      setIsLoading(false);
    } else if (!isQueryLoading) {
      setIsLoading(false);
    }
  }, [serverKyc, isQueryLoading]);

  // Handle Save Step 1: Personal (All fields required, Indian standard)
  const handleSavePersonal = async () => {
    if (!name.trim()) {
      Alert.alert("Full Name Required", "Please enter your full legal name as per government records.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      Alert.alert("Email Address Required", "Please enter a valid email address.");
      return;
    }
    if (!phone.trim()) {
      Alert.alert("Phone Number Required", "Mobile phone number is required.");
      return;
    }
    if (!dobIndian.trim()) {
      Alert.alert("Date of Birth Required", "Please enter your date of birth in Indian standard DD/MM/YYYY format.");
      return;
    }

    // Age validation using Indian standard
    const ageResult = validateDateAndAge(dobIndian);
    if (!ageResult.isValid) {
      Alert.alert("Invalid Date of Birth", ageResult.error || "Please enter date in DD/MM/YYYY format (e.g. 15/05/1998).");
      return;
    }
    if ((ageResult.age ?? 0) < 18) {
      Alert.alert("Age Restriction", "You must be at least 18 years old to register as a fleet driver.");
      return;
    }

    if (!pincode.trim() || !isValidIndianPincode(pincode)) {
      Alert.alert("Valid PIN Code Required", "Please enter a valid 6-digit Indian Postal PIN code (e.g. 682017).");
      return;
    }
    if (!selectedState.trim()) {
      Alert.alert("State Required", "Please select or verify your State / Union Territory.");
      return;
    }
    if (!selectedDistrict.trim()) {
      Alert.alert("District Required", "Please select or verify your District.");
      return;
    }
    if (!selectedCity.trim() && !selectedDistrict.trim()) {
      Alert.alert("City / Town Required", "Please select or enter your City / Town / Locality.");
      return;
    }

    const isoDob = parseIndianDateToIso(dobIndian);
    const cityVal = selectedCity.trim() || selectedDistrict.trim();
    const addressObj = {
      district: selectedDistrict.trim(),
      city: cityVal,
      state: selectedState.trim(),
      pincode: pincode.trim(),
      formatted: `${cityVal && cityVal !== selectedDistrict.trim() ? cityVal + ", " : ""}${selectedDistrict.trim()}, ${selectedState.trim()} - ${pincode.trim()}`,
    };

    setIsSavingPersonal(true);
    try {
      await saveKycPersonal({
        name: name.trim(),
        email: email.trim(),
        date_of_birth: isoDob,
        gender,
        address: addressObj,
      });
      setCurrentMode("step2");
    } catch (err: any) {
      const rawMsg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message || "";
      const friendly = (rawMsg && typeof rawMsg === "string" && !rawMsg.includes("status code"))
        ? rawMsg
        : "We couldn't save your personal details. Please check your internet connection and try again.";
      Alert.alert("Couldn't Save Details", friendly, [{ text: "Try Again" }]);
    } finally {
      setIsSavingPersonal(false);
    }
  };

  // Handle Save Step 3 Sub-steps
  const handleSaveSubDl = async () => {
    if (!dlNumber.trim()) {
      Alert.alert("Licence Number Required", "Please enter your Driving Licence number.");
      return;
    }
    if (!dlFrontUrl) {
      Alert.alert("Front Photo Required", "Please upload the front photo of your Driving Licence.");
      return;
    }
    try {
      await saveKycDocument("driving_licence", {
        front_image_url: dlFrontUrl,
        back_image_url: dlBackUrl || undefined,
        document_number: dlNumber.trim().toUpperCase(),
        expiry_date: dlExpiry ? parseIndianDateToIso(dlExpiry) : undefined,
        license_types: dlCategories,
      });
      setStep3Sub(2);
    } catch (err: any) {
      const rawMsg = err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || "";
      const friendly = (rawMsg && typeof rawMsg === "string" && !rawMsg.includes("status code"))
        ? rawMsg
        : "We couldn't save your Driving Licence details. Please check your internet connection and try again.";
      Alert.alert("Couldn't Save Driving Licence", friendly, [{ text: "Try Again" }]);
    }
  };

  const handleSaveSubId = async () => {
    if (!idNumber.trim()) {
      Alert.alert("ID Number Required", `Please enter your ${idSubType === "aadhaar" ? "Aadhaar" : "Voter ID"} number.`);
      return;
    }
    if (!idFrontUrl) {
      Alert.alert("Front Photo Required", "Please upload the front photo of your Identity Card.");
      return;
    }
    try {
      await saveKycDocument("identity_card", {
        front_image_url: idFrontUrl,
        back_image_url: idBackUrl || undefined,
        document_number: idNumber.trim(),
        id_sub_type: idSubType,
      });
      setStep3Sub(3);
    } catch (err: any) {
      const rawMsg = err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || "";
      const friendly = (rawMsg && typeof rawMsg === "string" && !rawMsg.includes("status code"))
        ? rawMsg
        : "We couldn't save your Identity Card details. Please check your internet connection and try again.";
      Alert.alert("Couldn't Save Identity Card", friendly, [{ text: "Try Again" }]);
    }
  };

  const handleSaveSubPan = async () => {
    if (!panNumber.trim()) {
      Alert.alert("PAN Number Required", "Please enter your PAN Card number.");
      return;
    }
    if (!panFrontUrl) {
      Alert.alert("PAN Photo Required", "Please upload the front photo of your PAN Card.");
      return;
    }
    try {
      await saveKycDocument("pan_card", {
        front_image_url: panFrontUrl,
        document_number: panNumber.trim().toUpperCase(),
      });
      setStep3Sub(4);
    } catch (err: any) {
      const rawMsg = err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || "";
      const friendly = (rawMsg && typeof rawMsg === "string" && !rawMsg.includes("status code"))
        ? rawMsg
        : "We couldn't save your PAN Card details. Please check your internet connection and try again.";
      Alert.alert("Couldn't Save PAN Card", friendly, [{ text: "Try Again" }]);
    }
  };

  const handleSaveSubPcc = async () => {
    if (!pccFrontUrl) {
      Alert.alert("PCC Certificate Required", "Police Clearance Certificate is strictly required for fleet onboarding. Please upload the certificate.");
      return;
    }
    try {
      await saveKycDocument("police_clearance", {
        front_image_url: pccFrontUrl,
        document_number: pccNumber.trim() || undefined,
        issue_date: pccIssueDate ? parseIndianDateToIso(pccIssueDate) : undefined,
      });
      setCurrentMode("step4");
    } catch (err: any) {
      const rawMsg = err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || "";
      const friendly = (rawMsg && typeof rawMsg === "string" && !rawMsg.includes("status code"))
        ? rawMsg
        : "We couldn't save your Police Clearance Certificate. Please check your internet connection and try again.";
      Alert.alert("Couldn't Save PCC", friendly, [{ text: "Try Again" }]);
    }
  };

  // Handle Save Step 4: Nominee
  const handleSaveNominee = async () => {
    if (!nomineeName.trim()) {
      Alert.alert("Nominee Name Required", "Please enter the full legal name of your nominee.");
      return;
    }
    const cleanPhone = nomineePhone.trim().replace(/\D/g, "");
    if (!cleanPhone) {
      Alert.alert("Emergency Contact Number Required", "Please enter a valid mobile number for your nominee / emergency contact.");
      return;
    }
    if (cleanPhone.length !== 10) {
      Alert.alert("Invalid Phone Number", "Please enter a valid 10-digit mobile number for your nominee / emergency contact.");
      return;
    }
    try {
      await saveKycNominee({
        nominee_name: nomineeName.trim(),
        nominee_relationship: nomineeRelationship,
        nominee_relation: nomineeRelationship,
        nominee_phone: cleanPhone,
        nominee_dob: nomineeDob ? parseIndianDateToIso(nomineeDob) : undefined,
        nominee_id_url: nomineeIdUrl || undefined,
      });
      setCurrentMode("step5");
    } catch (err: any) {
      const rawMsg = err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || "";
      const friendly = (rawMsg && typeof rawMsg === "string" && !rawMsg.includes("status code"))
        ? rawMsg
        : "We couldn't save your nominee details. Please check your internet connection and try again.";
      Alert.alert("Couldn't Save Nominee Details", friendly, [{ text: "Try Again" }]);
    }
  };

  // Handle Final Submit - pre-validates locally before calling API
  const handleFinalSubmit = async () => {
    if (!declarationAgreed) {
      Alert.alert(
        "One More Step",
        "Please tick the declaration checkbox below to confirm your documents are genuine before submitting.",
        [{ text: "OK, Got it" }]
      );
      return;
    }

    // --- Local pre-flight checklist (mirrors backend strict checks) ---
    const missingItems: string[] = [];

    const hasDl = Boolean(
      dlFrontUrl || dlFrontLocalUri || getDoc("driving_licence")?.document_url
    );
    const hasId = Boolean(
      idFrontUrl || idFrontLocalUri || getDoc("identity_card")?.document_url
    );
    const hasPan = Boolean(
      panFrontUrl || panFrontLocalUri || getDoc("pan_card")?.document_url
    );
    const hasPcc = Boolean(
      pccFrontUrl || pccFrontLocalUri || getDoc("police_clearance")?.document_url
    );
    const hasSelfie = Boolean(
      selfieUrl || selfieLocalUri || kycData?.selfie_url
    );
    const hasNominee = Boolean(
      nomineeName.trim() || kycData?.nominee_name
    );

    if (!hasSelfie) missingItems.push("📸 Your live profile selfie (Step 2)");
    if (!hasDl) missingItems.push("🪪 Driving Licence photo (Step 3)");
    if (!hasId) missingItems.push("🪪 Identity Card / Aadhaar / Voter ID (Step 3)");
    if (!hasPan) missingItems.push("🗂 PAN Card photo (Step 3)");
    if (!hasPcc) missingItems.push("📜 Police Clearance Certificate / PCC (Step 3)");
    if (!hasNominee) missingItems.push("👤 Nominee / Emergency contact details (Step 4)");

    if (missingItems.length > 0) {
      Alert.alert(
        "Some Items Are Missing",
        `Please complete the following before submitting:\n\n${missingItems.join("\n")}\n\nGo back to the relevant step and upload or fill in the missing information.`,
        [{ text: "Go Back & Complete", style: "default" }]
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await submitKyc();
      setCurrentMode("success");
    } catch (err: any) {
      // Parse the error message from the backend and display it human-friendly
      const rawMsg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "";

      // Map known backend messages to driver-friendly strings
      let friendlyMsg = "Something went wrong while submitting. Please check your internet connection and try again.";

      if (rawMsg.toLowerCase().includes("police clearance")) {
        friendlyMsg = "Your Police Clearance Certificate (PCC) is missing. Please go to Step 3 and upload it before submitting.";
      } else if (rawMsg.toLowerCase().includes("selfie")) {
        friendlyMsg = "Your live profile selfie is missing. Please go to Step 2 and take your selfie before submitting.";
      } else if (rawMsg.toLowerCase().includes("nominee")) {
        friendlyMsg = "Your nominee / emergency contact details are missing. Please go to Step 4 and fill in the required information.";
      } else if (rawMsg.toLowerCase().includes("driving licence") || rawMsg.toLowerCase().includes("driving license")) {
        friendlyMsg = "Your Driving Licence document is missing. Please go to Step 3 and upload it.";
      } else if (rawMsg.toLowerCase().includes("identity") || rawMsg.toLowerCase().includes("aadhaar") || rawMsg.toLowerCase().includes("voter")) {
        friendlyMsg = "Your Identity Card (Aadhaar/Voter ID) is missing. Please go to Step 3 and upload it.";
      } else if (rawMsg.toLowerCase().includes("pan")) {
        friendlyMsg = "Your PAN Card document is missing. Please go to Step 3 and upload it.";
      } else if (rawMsg.toLowerCase().includes("missing mandatory")) {
        // Already nicely worded by the backend
        friendlyMsg = rawMsg
          .replace("Cannot submit KYC. Missing mandatory items: ", "The following required items are still missing:\n\n")
          .replace(", ", "\n• ");
      } else if (rawMsg && typeof rawMsg === "string" && !rawMsg.includes("status code") && !rawMsg.includes("request failed")) {
        friendlyMsg = rawMsg;
      }

      Alert.alert(
        "Cannot Submit Yet",
        friendlyMsg,
        [{ text: "OK, I'll Fix It" }]
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Do Later action: saves whatever is filled and returns to home
  const handleDoLater = () => {
    Alert.alert(
      "Save Draft & Exit?",
      "Your entered progress has been preserved. You can resume KYC anytime from your home dashboard.",
      [
        { text: "Continue Verification", style: "cancel" },
        { text: "Exit to Home", onPress: () => router.replace("/(main)/home") },
      ]
    );
  };

  if (isLoading) {
    return (
      <View style={[styles.loadingCenter, { backgroundColor: theme.background, paddingTop: topInset }]}>
        <RNStatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.background} />
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loadingLabel, { color: theme.textSecondary }]}>
          Loading verification dossier...
        </Text>
      </View>
    );
  }

  // ==========================================
  // RENDER: SUCCESS SCREEN
  // ==========================================
  if (currentMode === "success") {
    return (
      <View style={[styles.safeArea, { backgroundColor: theme.surface, paddingTop: topInset }]}>
        <RNStatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.surface} />
        <View style={styles.successContainer}>
          <View
            style={[
              styles.successCircle,
              {
                backgroundColor: isDark
                  ? "rgba(16, 185, 129, 0.2)"
                  : "rgba(16, 185, 129, 0.12)",
              },
            ]}
          >
            <CheckCircleIcon color={theme.success} size={54} />
          </View>
          <Text style={[styles.successTitle, { color: theme.textPrimary }]}>
            KYC Dossier Submitted!
          </Text>
          <Text style={[styles.successSub, { color: theme.textSecondary }]}>
            Your documents and profile selfie have been securely transmitted to dispatch.
            Our verification compliance team will review your dossier within 24-48 business hours.
          </Text>

          <View
            style={[
              styles.reviewStatusBox,
              {
                backgroundColor: isDark ? "rgba(245, 158, 11, 0.15)" : "#FEF3C7",
                borderColor: isDark ? "rgba(245, 158, 11, 0.3)" : "#FDE68A",
              },
            ]}
          >
            <Text style={[styles.reviewStatusTitle, { color: "#D97706" }]}>
              ⏳ STATUS: UNDER REVIEW
            </Text>
            <Text style={[styles.reviewStatusDesc, { color: theme.textSecondary }]}>
              Live trip dispatches will unlock automatically as soon as your account is approved.
            </Text>
          </View>

          <Pressable
            onPress={() => router.replace("/(main)/home")}
            style={[styles.primaryCtaBtn, { backgroundColor: theme.primary, width: "100%" }]}
          >
            <Text style={styles.primaryCtaText}>Return to Dashboard</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ==========================================
  // RENDER: OVERVIEW / GATEWAY
  // ==========================================
  if (currentMode === "overview") {
    const isRejected = kycData?.status === "rejected";
    const isUnderReview = kycData?.status === "under_review";
    const isActive = kycData?.status === "active";

    // Step completion checks
    const s1Complete = Boolean(kycData?.date_of_birth);
    const s2Complete = Boolean(kycData?.selfie_url);
    const s3Complete =
      Boolean(getDoc("driving_licence")?.document_url) &&
      Boolean(getDoc("identity_card")?.document_url) &&
      Boolean(getDoc("pan_card")?.document_url) &&
      Boolean(getDoc("police_clearance")?.document_url);
    const s4Complete = Boolean(kycData?.nominee_name);
    const s5Complete = isUnderReview || isActive;

    const rf = kycData?.rejected_fields || [];
    const isS1Rejected = isRejected && rf.includes("personal_details");
    const isS2Rejected = isRejected && rf.includes("selfie");
    const isS3Rejected =
      isRejected &&
      (rf.includes("driving_licence") ||
        rf.includes("identity_card") ||
        rf.includes("pan_card") ||
        rf.includes("police_clearance"));
    const isS4Rejected = isRejected && rf.includes("nominee_details");

    const completedCount = [s1Complete, s2Complete, s3Complete, s4Complete, s5Complete].filter(Boolean).length;
    const progressPercent = (completedCount / 5) * 100;

    const STEPS = [
      {
        num: 1,
        icon: "👤",
        title: "Personal Information",
        meta: "Name, Phone, Email, DOB & Address",
        complete: s1Complete,
        rejected: isS1Rejected,
        onPress: () => {
          if (isUnderReview) {
            Alert.alert("Dossier Under Review", "Your KYC submission is locked. View submitted records in Step 5.", [
              { text: "Cancel", style: "cancel" },
              { text: "View Dossier", onPress: () => setCurrentMode("step5") },
            ]);
          } else {
            setCurrentMode("step1");
          }
        },
      },
      {
        num: 2,
        icon: "🤳",
        title: "Profile Live Selfie",
        meta: "Clear frontal photo with lighting guidelines",
        complete: s2Complete,
        rejected: isS2Rejected,
        onPress: () => {
          if (isUnderReview) {
            Alert.alert("Dossier Under Review", "Your KYC submission is locked. View submitted records in Step 5.", [
              { text: "Cancel", style: "cancel" },
              { text: "View Dossier", onPress: () => setCurrentMode("step5") },
            ]);
          } else {
            setCurrentMode("step2");
          }
        },
      },
      {
        num: 3,
        icon: "📋",
        title: "Core Documents",
        meta: "DL · Aadhaar/Voter · PAN · PCC",
        complete: s3Complete,
        rejected: isS3Rejected,
        onPress: () => {
          if (isUnderReview) {
            Alert.alert("Dossier Under Review", "Your KYC submission is locked. View submitted records in Step 5.", [
              { text: "Cancel", style: "cancel" },
              { text: "View Dossier", onPress: () => setCurrentMode("step5") },
            ]);
          } else {
            setCurrentMode("step3");
            setStep3Sub(1);
          }
        },
      },
      {
        num: 4,
        icon: "🛡️",
        title: "Nominee & Emergency",
        meta: "Emergency contact, relationship & ID proof",
        complete: s4Complete,
        rejected: isS4Rejected,
        onPress: () => {
          if (isUnderReview) {
            Alert.alert("Dossier Under Review", "Your KYC submission is locked. View submitted records in Step 5.", [
              { text: "Cancel", style: "cancel" },
              { text: "View Dossier", onPress: () => setCurrentMode("step5") },
            ]);
          } else {
            setCurrentMode("step4");
          }
        },
      },
      {
        num: 5,
        icon: "✅",
        title: "Review & Submit",
        meta: isUnderReview
          ? "Submitted · Under review by dispatch"
          : isActive
          ? "Verified & Approved"
          : "Verify all details and transmit dossier",
        complete: s5Complete,
        rejected: false,
        onPress: () => setCurrentMode("step5"),
      },
    ];

    return (
      <View style={[styles.safeArea, { backgroundColor: theme.surface, paddingTop: topInset }]}>
        <RNStatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.surface} />

        {/* App-wide branding header */}

        {/* Back navigation + page title sub-bar */}
        <View style={[styles.topHeader, { borderTopWidth: 0 }]}>
          <Pressable onPress={() => router.back()} style={styles.backIconButton}>
            <ArrowLeftIcon color={theme.textPrimary} size={22} />
          </Pressable>
          <Text style={[styles.topHeaderTitle, { color: theme.textPrimary }]}>
            Driver KYC Verification
          </Text>
          <View style={{ width: 32 }} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { backgroundColor: theme.background }]}
          showsVerticalScrollIndicator={false}
        >

          {/* ── HERO CARD ── */}
          <View
            style={[
              styles.overviewHeroCard,
              {
                backgroundColor: isActive
                  ? isDark ? "rgba(16,185,129,0.12)" : "#ECFDF5"
                  : isUnderReview
                  ? isDark ? "rgba(245,158,11,0.12)" : "#FFFBEB"
                  : isRejected
                  ? isDark ? "rgba(239,68,68,0.12)" : "#FEF2F2"
                  : isDark ? theme.surfaceElevated : "#F0F4FF",
                borderColor: isActive
                  ? isDark ? "rgba(16,185,129,0.35)" : "#6EE7B7"
                  : isUnderReview
                  ? isDark ? "rgba(245,158,11,0.35)" : "#FCD34D"
                  : isRejected
                  ? isDark ? "rgba(239,68,68,0.35)" : "#FCA5A5"
                  : isDark ? theme.border : "#C7D7FE",
              },
            ]}
          >
            {/* Status chip row */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 20,
                  backgroundColor: isActive
                    ? "rgba(16,185,129,0.15)"
                    : isUnderReview
                    ? "rgba(245,158,11,0.15)"
                    : isRejected
                    ? "rgba(239,68,68,0.15)"
                    : "rgba(99,102,241,0.12)",
                }}
              >
                <Text style={{ fontSize: 13 }}>
                  {isActive ? "✅" : isUnderReview ? "⏳" : isRejected ? "⚠️" : "📝"}
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "700",
                    letterSpacing: 0.5,
                    color: isActive
                      ? theme.success
                      : isUnderReview
                      ? "#D97706"
                      : isRejected
                      ? theme.danger
                      : theme.primary,
                  }}
                >
                  {isActive ? "ACTIVE DRIVER" : isUnderReview ? "UNDER REVIEW" : isRejected ? "ACTION REQUIRED" : "IN PROGRESS"}
                </Text>
              </View>
              <Text style={{ fontSize: 11, fontWeight: "600", color: theme.textMuted }}>
                {completedCount}/5 steps
              </Text>
            </View>

            {/* Title */}
            <Text style={[styles.introTitle, { color: theme.textPrimary, marginTop: 10 }]}>
              {isActive ? "🎉 KYC Fully Approved!" : isUnderReview ? "Dossier Under Review" : isRejected ? "Dossier Needs Attention" : "5-Step Fleet Onboarding"}
            </Text>
            <Text style={[styles.introDesc, { color: theme.textSecondary, marginTop: 4 }]}>
              {isUnderReview
                ? "All 5 steps submitted and transmitted to admin dispatch. Documents are undergoing compliance checks."
                : isActive
                ? "Your identity and documents are verified. You are cleared for active trip assignments."
                : isRejected
                ? kycData?.rejection_reason || "Some details did not pass verification. Inspect the flagged steps below, correct them, and resubmit."
                : "Complete all 5 steps to verify your identity and unlock active fleet assignments."}
            </Text>

            {/* Progress bar */}
            <View style={{ marginTop: 14 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: "600", color: theme.textMuted }}>Completion Progress</Text>
                <Text style={{ fontSize: 11, fontWeight: "700", color: isActive ? theme.success : theme.primary }}>
                  {Math.round(progressPercent)}%
                </Text>
              </View>
              <View
                style={{
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)",
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: "100%",
                    width: `${progressPercent}%`,
                    borderRadius: 4,
                    backgroundColor: isActive
                      ? theme.success
                      : isRejected
                      ? theme.danger
                      : theme.primary,
                  }}
                />
              </View>
            </View>
          </View>

          {/* ── STEP CARDS ── */}
          <View style={styles.stepsList}>
            {STEPS.map((step, idx) => {
              const isLast = idx === STEPS.length - 1;
              const statusColor = step.rejected
                ? theme.danger
                : step.complete
                ? theme.success
                : theme.primary;

              return (
                <View key={step.num} style={{ position: "relative" }}>
                  {/* Connector line between cards */}
                  {!isLast && (
                    <View
                      style={{
                        position: "absolute",
                        left: 28,
                        top: 56,
                        width: 2,
                        height: 16,
                        backgroundColor: step.complete
                          ? isDark ? "rgba(16,185,129,0.4)" : "#A7F3D0"
                          : isDark ? "rgba(255,255,255,0.07)" : "#E5E7EB",
                        zIndex: 1,
                      }}
                    />
                  )}

                  <Pressable
                    onPress={step.onPress}
                    style={({ pressed }) => [
                      styles.stepCard,
                      {
                        backgroundColor: step.rejected
                          ? isDark ? "rgba(239,68,68,0.08)" : "#FFF5F5"
                          : step.complete
                          ? isDark ? "rgba(16,185,129,0.07)" : "#F0FDF4"
                          : theme.surface,
                        borderColor: step.rejected
                          ? isDark ? "rgba(239,68,68,0.4)" : "#FCA5A5"
                          : step.complete
                          ? isDark ? "rgba(16,185,129,0.3)" : "#86EFAC"
                          : theme.border,
                        opacity: pressed ? 0.85 : 1,
                        transform: [{ scale: pressed ? 0.985 : 1 }],
                      },
                    ]}
                  >
                    {/* Step number circle */}
                    <View
                      style={[
                        styles.stepNumCircle,
                        {
                          backgroundColor: step.rejected
                            ? theme.danger
                            : step.complete
                            ? theme.success
                            : isDark ? "rgba(99,102,241,0.15)" : "#EEF2FF",
                          borderWidth: step.complete || step.rejected ? 0 : 1.5,
                          borderColor: isDark ? "rgba(99,102,241,0.3)" : "#C7D2FE",
                        },
                      ]}
                    >
                      {step.rejected ? (
                        <AlertTriangleIcon color="#FFFFFF" size={14} />
                      ) : step.complete ? (
                        <CheckCircleIcon color="#FFFFFF" size={16} />
                      ) : (
                        <Text style={[styles.stepNumText, { color: isDark ? theme.primary : "#4F46E5" }]}>
                          {step.num}
                        </Text>
                      )}
                    </View>

                    {/* Emoji icon */}
                    <Text style={{ fontSize: 22, lineHeight: 28 }}>{step.icon}</Text>

                    {/* Text content */}
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <Text style={[styles.stepTitle, { color: theme.textPrimary }]}>
                          {step.title}
                        </Text>
                        {step.rejected && (
                          <View
                            style={{
                              backgroundColor: isDark ? "rgba(239,68,68,0.2)" : "#FEE2E2",
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: theme.danger,
                            }}
                          >
                            <Text style={{ color: theme.danger, fontSize: 9, fontWeight: "800", letterSpacing: 0.5 }}>
                              FIX NEEDED
                            </Text>
                          </View>
                        )}
                        {step.complete && !step.rejected && (
                          <View
                            style={{
                              backgroundColor: isDark ? "rgba(16,185,129,0.15)" : "#DCFCE7",
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                              borderRadius: 6,
                            }}
                          >
                            <Text style={{ color: theme.success, fontSize: 9, fontWeight: "700" }}>DONE</Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.stepMeta, { color: theme.textSecondary }]}>
                        {step.meta}
                      </Text>
                    </View>

                    {/* Right arrow */}
                    <View
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <ChevronRightIcon color={statusColor} size={15} />
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </View>

          {/* ── PRIMARY CTA ── */}
          <View style={styles.gatewayActions}>
            <Pressable
              onPress={() => {
                if (isUnderReview || isActive) {
                  setCurrentMode("step5");
                } else if (!s1Complete) {
                  setCurrentMode("step1");
                } else if (!s2Complete) {
                  setCurrentMode("step2");
                } else if (!s3Complete) {
                  setCurrentMode("step3");
                  setStep3Sub(1);
                } else if (!s4Complete) {
                  setCurrentMode("step4");
                } else {
                  setCurrentMode("step5");
                }
              }}
              style={({ pressed }) => [
                styles.primaryCtaBtn,
                {
                  backgroundColor: isActive
                    ? theme.success
                    : isUnderReview
                    ? "#D97706"
                    : isRejected
                    ? theme.danger
                    : theme.primary,
                  opacity: pressed ? 0.88 : 1,
                  shadowColor: isActive ? theme.success : theme.primary,
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.3,
                  shadowRadius: 8,
                  elevation: 4,
                },
              ]}
            >
              <Text style={[styles.primaryCtaText, { fontSize: 15, fontWeight: "800" }]}>
                {isRejected
                  ? "⚠️  Fix & Resubmit Dossier"
                  : isUnderReview
                  ? "🔍  View Submitted Dossier"
                  : isActive
                  ? "✅  View Approved KYC Records"
                  : s1Complete
                  ? "▶  Continue Verification"
                  : "🚀  Start KYC Process"}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleDoLater}
              style={[styles.secondaryCtaBtn, { borderColor: theme.border }]}
            >
              <Text style={[styles.secondaryCtaText, { color: theme.textSecondary }]}>
                {isUnderReview || isActive ? "Return to Dashboard" : "Save Draft & Do Later"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ==========================================
  // RENDER: STEP 1: PERSONAL DETAILS
  // ==========================================
  if (currentMode === "step1") {
    return (
      <View style={[styles.safeArea, { backgroundColor: theme.surface, paddingTop: topInset }]}>
        <RNStatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.surface} />
        {/* Step Header with Back to Overview */}
        <View style={styles.topHeader}>
          <Pressable
            onPress={() => setCurrentMode("overview")}
            style={styles.backIconButton}
            hitSlop={12}
          >
            <ArrowLeftIcon color={theme.textPrimary} size={22} />
          </Pressable>
          <View style={styles.headerCenterCol}>
            <Text style={[styles.topHeaderTitle, { color: theme.textPrimary }]}>
              Step 1: Personal Details
            </Text>
            <Text style={[styles.headerStepCounter, { color: theme.textMuted }]}>
              Step 1 of 5 • 20% Completed
            </Text>
          </View>
          <Pressable onPress={handleDoLater} style={styles.doLaterBtn}>
            <Text style={[styles.headerLaterText, { color: theme.primary }]}>Do Later</Text>
          </Pressable>
        </View>

        {/* Progress Bar Track */}
        <View style={[styles.stepProgressBarTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#E2E8F0" }]}>
          <View style={[styles.stepProgressBarFill, { width: "20%", backgroundColor: theme.primary }]} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { backgroundColor: theme.background }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.formCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.sectionHeaderRow}>
              <View style={[styles.sectionIconBadge, { backgroundColor: isDark ? "rgba(79, 70, 229, 0.2)" : "rgba(79, 70, 229, 0.1)" }]}>
                <UserIcon color={theme.primary} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardHeading, { color: theme.textPrimary }]}>
                  Personal Identification
                </Text>
                <Text style={[styles.cardSubheading, { color: theme.textSecondary }]}>
                  All fields marked with <Text style={{ color: theme.danger, fontWeight: "700" }}>*</Text> are strictly required for compliance.
                </Text>
              </View>
            </View>

            {/* Name */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>
                Full Legal Name <Text style={{ color: theme.danger }}>*</Text>
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Enter full legal name as per Aadhaar"
                placeholderTextColor={theme.textMuted}
                style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
              />
            </View>

            {/* Email */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>
                Email Address <Text style={{ color: theme.danger }}>*</Text>
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="driver@example.com"
                placeholderTextColor={theme.textMuted}
                style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
              />
            </View>

            {/* Phone (DISABLED / LOCKED) */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelWithBadge}>
                <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>
                  Mobile Phone Number <Text style={{ color: theme.danger }}>*</Text>
                </Text>
                <View style={styles.lockedPill}>
                  <LockIcon color={theme.textMuted} size={12} />
                  <Text style={[styles.lockedPillText, { color: theme.textMuted }]}>Locked (Login ID)</Text>
                </View>
              </View>
              <TextInput
                value={phone}
                editable={false}
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: isDark ? "rgba(255, 255, 255, 0.05)" : "#F1F5F9",
                    borderColor: theme.border,
                    color: theme.textSecondary,
                  },
                ]}
              />
              <Text style={[styles.fieldHelper, { color: theme.textMuted }]}>
                Phone number is permanently linked to your login and cannot be altered.
              </Text>
            </View>

            {/* DOB - Indian Standard DD/MM/YYYY */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelWithBadge}>
                <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>
                  Date of Birth (DD/MM/YYYY) <Text style={{ color: theme.danger }}>*</Text>
                </Text>
                <View style={[styles.standardBadge, { backgroundColor: isDark ? "rgba(79, 70, 229, 0.15)" : "#EEF2FF" }]}>
                  <Text style={[styles.standardBadgeText, { color: theme.primary }]}>🇮🇳 Indian Standard</Text>
                </View>
              </View>

              <View style={[styles.inputBoxWithIcon, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <CalendarIcon color={theme.textMuted} size={18} />
                <TextInput
                  value={dobIndian}
                  onChangeText={(text) => {
                    const masked = maskIndianDateInput(text);
                    setDobIndian(masked);
                  }}
                  keyboardType="numeric"
                  maxLength={10}
                  placeholder="DD/MM/YYYY (e.g. 15/05/1998)"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.inputBoxInner, { color: theme.textPrimary }]}
                />
                {dobIndian.length === 10 && (
                  <View style={{ marginRight: 6 }}>
                    {(() => {
                      const res = validateDateAndAge(dobIndian);
                      return res.isValid && (res.age ?? 0) >= 18 ? (
                        <CheckCircleIcon color={theme.success} size={18} />
                      ) : (
                        <AlertTriangleIcon color={theme.danger} size={18} />
                      );
                    })()}
                  </View>
                )}
              </View>

              {/* Live age / validation feedback pill */}
              {dobIndian.length > 0 && (
                <View style={[
                  styles.ageFeedbackPill,
                  {
                    backgroundColor: (() => {
                      const res = validateDateAndAge(dobIndian);
                      return res.isValid && (res.age ?? 0) >= 18
                        ? (isDark ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5")
                        : (isDark ? "rgba(239, 68, 68, 0.15)" : "#FEF2F2");
                    })(),
                    borderColor: (() => {
                      const res = validateDateAndAge(dobIndian);
                      return res.isValid && (res.age ?? 0) >= 18 ? "#10B981" : "#EF4444";
                    })(),
                  }
                ]}>
                  {(() => {
                    const res = validateDateAndAge(dobIndian);
                    if (res.isValid && (res.age ?? 0) >= 18) {
                      return (
                        <>
                          <CheckCircleIcon color="#10B981" size={14} />
                          <Text style={[styles.ageFeedbackText, { color: "#10B981" }]}>
                            Age: {res.age} years • Eligible to drive
                          </Text>
                        </>
                      );
                    }
                    return (
                      <>
                        <AlertTriangleIcon color="#EF4444" size={14} />
                        <Text style={[styles.ageFeedbackText, { color: "#EF4444" }]}>
                          {res.error || (res.age !== null ? `Age: ${res.age} years • Must be at least 18 years old` : "Enter complete DD/MM/YYYY")}
                        </Text>
                      </>
                    );
                  })()}
                </View>
              )}
              <Text style={[styles.fieldHelper, { color: theme.textMuted }]}>
                Enter day, month, and 4-digit year as per your official Government records.
              </Text>
            </View>

            {/* Gender */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>
                Gender <Text style={{ color: theme.danger }}>*</Text>
              </Text>
              <View style={styles.genderRow}>
                {(["male", "female", "other"] as const).map((g) => (
                  <Pressable
                    key={g}
                    onPress={() => setGender(g)}
                    style={[
                      styles.genderPill,
                      gender === g
                        ? { backgroundColor: theme.primary, borderColor: theme.primary }
                        : { backgroundColor: theme.surface, borderColor: theme.border },
                    ]}
                  >
                    <Text
                      style={[
                        styles.genderPillText,
                        { color: gender === g ? "#FFFFFF" : theme.textPrimary },
                      ]}
                    >
                      {g.charAt(0).toUpperCase() + g.slice(1)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Indian Administrative Location Section (PIN Code First + State & District) */}
            <View style={styles.addressSectionBox}>
              <View style={styles.addressSectionHeader}>
                <MapPinIcon color={theme.primary} size={20} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.addressSectionTitle, { color: theme.textPrimary }]}>
                    Operating Address / Jurisdiction <Text style={{ color: theme.danger }}>*</Text>
                  </Text>
                  <Text style={[styles.fieldHelper, { color: theme.textMuted }]}>
                    Enter your 6-digit PIN code to auto-detect State & District.
                  </Text>
                </View>
                <View style={styles.inFlagPill}>
                  <Text style={styles.inFlagText}>🇮🇳 Indian PIN</Text>
                </View>
              </View>

              {/* 1. Postal PIN Code (6 Digits) - FIRST */}
              <View style={styles.subFieldGroup}>
                <View style={styles.labelWithBadge}>
                  <Text style={[styles.fieldSubLabel, { color: theme.textPrimary }]}>
                    Postal PIN Code (6 Digits) <Text style={{ color: theme.danger }}>*</Text>
                  </Text>
                  {isDetectingLocation ? (
                    <View style={styles.detectingPill}>
                      <ActivityIndicator size="small" color={theme.primary} />
                      <Text style={[styles.detectingText, { color: theme.primary }]}>Detecting...</Text>
                    </View>
                  ) : pincodeVerified ? (
                    <View style={[styles.pincodeValidPill, { backgroundColor: isDark ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5" }]}>
                      <Text style={{ fontSize: 11, fontWeight: "600", color: "#10B981" }}>
                        ✓ Verified Location
                      </Text>
                    </View>
                  ) : pincode.length === 6 && !isValidIndianPincode(pincode) ? (
                    <View style={[styles.pincodeValidPill, { backgroundColor: isDark ? "rgba(239, 68, 68, 0.15)" : "#FEF2F2" }]}>
                      <Text style={{ fontSize: 11, fontWeight: "600", color: "#EF4444" }}>
                        Invalid PIN
                      </Text>
                    </View>
                  ) : null}
                </View>
                <TextInput
                  value={pincode}
                  onChangeText={handlePincodeChange}
                  keyboardType="numeric"
                  maxLength={6}
                  placeholder="6-digit PIN code (e.g. 682017)"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.inputBox,
                    {
                      backgroundColor: theme.surface,
                      borderColor: pincodeVerified ? "#10B981" : theme.border,
                      color: theme.textPrimary,
                      letterSpacing: 2,
                    },
                  ]}
                />
                {/* Auto-detected pill banner or fallback notice */}
                {pincodeVerified && (selectedDistrict || selectedCity) && selectedState ? (
                  <View style={[styles.detectedLocationBanner, { backgroundColor: isDark ? "rgba(16, 185, 129, 0.12)" : "#F0FDF4", borderColor: "#10B981" }]}>
                    <CheckCircleIcon color="#10B981" size={16} />
                    <Text style={[styles.detectedLocationText, { color: isDark ? "#34D399" : "#047857" }]}>
                      Auto-detected: {[selectedCity && selectedCity !== selectedDistrict ? selectedCity : null, selectedDistrict, selectedState].filter(Boolean).join(", ")}
                    </Text>
                  </View>
                ) : null}
                {locationLookupError ? (
                  <View style={[styles.detectedLocationBanner, { backgroundColor: isDark ? "rgba(239, 68, 68, 0.12)" : "#FEF2F2", borderColor: "#F87171" }]}>
                    <Text style={[styles.detectedLocationText, { color: isDark ? "#F87171" : "#B91C1C" }]}>
                      {locationLookupError}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* 2. State Dropdown & District Dropdown Grid */}
              <View style={styles.twoColRow}>
                {/* State Dropdown */}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldSubLabel, { color: theme.textPrimary }]}>
                    State / UT <Text style={{ color: theme.danger }}>*</Text>
                  </Text>
                  <Pressable
                    onPress={() => {
                      setStateSearch("");
                      setIsStateModalVisible(true);
                    }}
                    style={[styles.dropdownSelector, { backgroundColor: theme.surface, borderColor: theme.border }]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.dropdownSelectorText, { color: selectedState ? theme.textPrimary : theme.textMuted }]}
                    >
                      {selectedState || "Select State"}
                    </Text>
                    <ChevronDownIcon color={theme.textMuted} size={16} />
                  </Pressable>
                </View>

                {/* District Dropdown */}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldSubLabel, { color: theme.textPrimary }]}>
                    District <Text style={{ color: theme.danger }}>*</Text>
                  </Text>
                  <Pressable
                    onPress={() => {
                      if (!selectedState) {
                        Alert.alert("Select State First", "Please select your state before choosing a district.");
                        return;
                      }
                      setDistrictSearch("");
                      setIsDistrictModalVisible(true);
                    }}
                    style={[styles.dropdownSelector, { backgroundColor: theme.surface, borderColor: theme.border }]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.dropdownSelectorText, { color: selectedDistrict ? theme.textPrimary : theme.textMuted }]}
                    >
                      {selectedDistrict || "Select District"}
                    </Text>
                    <ChevronDownIcon color={theme.textMuted} size={16} />
                  </Pressable>
                </View>
              </View>

              {/* 3. City / Town / Locality Dropdown */}
              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <Text style={[styles.fieldSubLabel, { color: theme.textPrimary, marginBottom: 0 }]}>
                    City / Town / Locality <Text style={{ color: theme.danger }}>*</Text>
                  </Text>
                  {availableCities.length > 0 && (
                    <Text style={{ fontSize: 11, color: theme.primary, fontWeight: "600" }}>
                      {availableCities.length} {availableCities.length === 1 ? "locality" : "localities"} found
                    </Text>
                  )}
                </View>
                <Pressable
                  onPress={() => {
                    setCitySearch("");
                    setIsCityModalVisible(true);
                  }}
                  style={[styles.dropdownSelector, { backgroundColor: theme.surface, borderColor: theme.border }]}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.dropdownSelectorText, { color: selectedCity ? theme.textPrimary : theme.textMuted }]}
                  >
                    {selectedCity || (availableCities.length > 0 ? "Select City / Locality" : "Select or type City / Town")}
                  </Text>
                  <ChevronDownIcon color={theme.textMuted} size={16} />
                </Pressable>
              </View>

              {/* 4. Real-time Location Preview Card */}
              {(selectedCity || selectedDistrict || selectedState || pincode) && (
                <View style={[styles.addressPreviewCard, { backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "#F8FAFC", borderColor: theme.border }]}>
                  <View style={styles.previewHeaderRow}>
                    <Text style={[styles.previewHeading, { color: theme.textMuted }]}>
                      SERVICE REGION PREVIEW
                    </Text>
                    {pincode ? (
                      <Text style={styles.previewPinBadge}>
                        PIN: {pincode}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.previewContentText, { color: theme.textPrimary }]}>
                    {[selectedCity && selectedCity !== selectedDistrict ? selectedCity : null, selectedDistrict, selectedState].filter(Boolean).join(", ") || "Select District & State"}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Action Row */}
          <View style={styles.wizardNavRow}>
            <Pressable
              onPress={() => setCurrentMode("overview")}
              style={[styles.secondaryCtaBtn, { borderColor: theme.border, flex: 1 }]}
            >
              <Text style={[styles.secondaryCtaText, { color: theme.textSecondary }]}>
                Overview
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSavePersonal}
              disabled={isSavingPersonal}
              style={[
                styles.primaryCtaBtn,
                { backgroundColor: theme.primary, flex: 2, opacity: isSavingPersonal ? 0.75 : 1 },
              ]}
            >
              {isSavingPersonal ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.primaryCtaText}>Saving Details...</Text>
                </View>
              ) : (
                <Text style={styles.primaryCtaText}>Save & Next: Selfie →</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>

        {/* State Selection Modal */}
        <Modal
          visible={isStateModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setIsStateModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContainer, { backgroundColor: theme.surface }]}>
              <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
                <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                  Select State / Union Territory
                </Text>
                <Pressable onPress={() => setIsStateModalVisible(false)} hitSlop={12}>
                  <XCloseIcon color={theme.textMuted} size={20} />
                </Pressable>
              </View>

              {/* Search Bar */}
              <View style={[styles.modalSearchBox, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#F1F5F9", borderColor: theme.border }]}>
                <SearchIcon color={theme.textMuted} size={16} />
                <TextInput
                  value={stateSearch}
                  onChangeText={setStateSearch}
                  placeholder="Search state..."
                  placeholderTextColor={theme.textMuted}
                  style={[styles.modalSearchInput, { color: theme.textPrimary }]}
                />
              </View>

              {/* Popular States Horizontal Scroll */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
                {POPULAR_INDIAN_STATES.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => {
                      setSelectedState(s);
                      setSelectedDistrict("");
                      setSelectedCity("");
                      setAvailableCities([]);
                      setIsStateModalVisible(false);
                    }}
                    style={[
                      styles.popularChip,
                      selectedState === s
                        ? { backgroundColor: theme.primary, borderColor: theme.primary }
                        : { backgroundColor: theme.surface, borderColor: theme.border },
                    ]}
                  >
                    <Text style={[styles.popularChipText, { color: selectedState === s ? "#FFFFFF" : theme.textPrimary }]}>
                      {s}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* All States List */}
              <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
                {INDIA_STATES_DATA.filter((item) =>
                  item.state.toLowerCase().includes(stateSearch.toLowerCase())
                ).map((item) => (
                  <Pressable
                    key={item.state}
                    onPress={() => {
                      setSelectedState(item.state);
                      setSelectedDistrict("");
                      setSelectedCity("");
                      setAvailableCities([]);
                      setIsStateModalVisible(false);
                    }}
                    style={[styles.modalListItem, { borderBottomColor: theme.border }]}
                  >
                    <Text style={[
                      styles.modalListItemText,
                      { color: selectedState === item.state ? theme.primary : theme.textPrimary, fontWeight: selectedState === item.state ? "700" : "500" }
                    ]}>
                      {item.state} {item.isUnionTerritory ? "(UT)" : ""}
                    </Text>
                    {selectedState === item.state && (
                      <CheckCircleIcon color={theme.primary} size={18} />
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* District Selection Modal */}
        <Modal
          visible={isDistrictModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setIsDistrictModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContainer, { backgroundColor: theme.surface }]}>
              <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
                <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                  Select District in {selectedState || "State"}
                </Text>
                <Pressable onPress={() => setIsDistrictModalVisible(false)} hitSlop={12}>
                  <XCloseIcon color={theme.textMuted} size={20} />
                </Pressable>
              </View>

              {/* Search Bar */}
              <View style={[styles.modalSearchBox, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#F1F5F9", borderColor: theme.border }]}>
                <SearchIcon color={theme.textMuted} size={16} />
                <TextInput
                  value={districtSearch}
                  onChangeText={setDistrictSearch}
                  placeholder="Search district..."
                  placeholderTextColor={theme.textMuted}
                  style={[styles.modalSearchInput, { color: theme.textPrimary }]}
                />
              </View>

              {/* Districts List */}
              <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
                {getDistrictsForState(selectedState)
                  .filter((dist) => dist.toLowerCase().includes(districtSearch.toLowerCase()))
                  .map((dist) => (
                    <Pressable
                      key={dist}
                      onPress={() => {
                        setSelectedDistrict(dist);
                        if (!selectedCity) {
                          setSelectedCity(dist);
                        }
                        setIsDistrictModalVisible(false);
                      }}
                      style={[styles.modalListItem, { borderBottomColor: theme.border }]}
                    >
                      <Text style={[
                        styles.modalListItemText,
                        { color: selectedDistrict === dist ? theme.primary : theme.textPrimary, fontWeight: selectedDistrict === dist ? "700" : "500" }
                      ]}>
                        {dist}
                      </Text>
                      {selectedDistrict === dist && (
                        <CheckCircleIcon color={theme.primary} size={18} />
                      )}
                    </Pressable>
                  ))}

                {/* Custom district option */}
                {districtSearch.trim().length > 0 && (
                  <Pressable
                    onPress={() => {
                      const d = districtSearch.trim();
                      setSelectedDistrict(d);
                      if (!selectedCity) {
                        setSelectedCity(d);
                      }
                      setIsDistrictModalVisible(false);
                    }}
                    style={[styles.modalListItem, { borderBottomColor: theme.border, backgroundColor: isDark ? "rgba(79, 70, 229, 0.1)" : "#EEF2FF" }]}
                  >
                    <Text style={[styles.modalListItemText, { color: theme.primary, fontWeight: "600" }]}>
                      Use "{districtSearch.trim()}" as custom city/district
                    </Text>
                    <CheckCircleIcon color={theme.primary} size={16} />
                  </Pressable>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* City / Locality Selection Modal */}
        <Modal
          visible={isCityModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setIsCityModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContainer, { backgroundColor: theme.surface }]}>
              <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>
                    Select City / Town / Locality
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>
                    {pincode ? `PIN: ${pincode}` : ""} {selectedDistrict ? `• ${selectedDistrict}` : ""}
                  </Text>
                </View>
                <Pressable onPress={() => setIsCityModalVisible(false)} hitSlop={12}>
                  <XCloseIcon color={theme.textMuted} size={20} />
                </Pressable>
              </View>

              {/* Search Bar */}
              <View style={[styles.modalSearchBox, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#F1F5F9", borderColor: theme.border }]}>
                <SearchIcon color={theme.textMuted} size={16} />
                <TextInput
                  value={citySearch}
                  onChangeText={setCitySearch}
                  placeholder="Search or enter city/town/locality..."
                  placeholderTextColor={theme.textMuted}
                  style={[styles.modalSearchInput, { color: theme.textPrimary }]}
                />
              </View>

              {/* Localities List */}
              <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
                {(() => {
                  const combined = Array.from(new Set([
                    ...availableCities,
                    ...(selectedDistrict ? [selectedDistrict] : []),
                  ])).filter(Boolean);

                  const filtered = combined.filter((c) =>
                    c.toLowerCase().includes(citySearch.toLowerCase())
                  );

                  return (
                    <>
                      {filtered.map((c) => (
                        <Pressable
                          key={c}
                          onPress={() => {
                            setSelectedCity(c);
                            setIsCityModalVisible(false);
                          }}
                          style={[styles.modalListItem, { borderBottomColor: theme.border }]}
                        >
                          <Text style={[
                            styles.modalListItemText,
                            { color: selectedCity === c ? theme.primary : theme.textPrimary, fontWeight: selectedCity === c ? "700" : "500" }
                          ]}>
                            {c}
                          </Text>
                          {selectedCity === c && (
                            <CheckCircleIcon color={theme.primary} size={18} />
                          )}
                        </Pressable>
                      ))}

                      {filtered.length === 0 && availableCities.length === 0 && (
                        <View style={{ paddingVertical: 20, alignItems: "center" }}>
                          <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: "center" }}>
                            No postal localities pre-loaded.{"\n"}Type your city / town name above to set it.
                          </Text>
                        </View>
                      )}
                    </>
                  );
                })()}

                {/* Custom city option */}
                {citySearch.trim().length > 0 && (
                  <Pressable
                    onPress={() => {
                      const typed = citySearch.trim();
                      setSelectedCity(typed);
                      if (!availableCities.includes(typed)) {
                        setAvailableCities((prev) => [typed, ...prev]);
                      }
                      setIsCityModalVisible(false);
                    }}
                    style={[styles.modalListItem, { borderBottomColor: theme.border, backgroundColor: isDark ? "rgba(79, 70, 229, 0.1)" : "#EEF2FF" }]}
                  >
                    <Text style={[styles.modalListItemText, { color: theme.primary, fontWeight: "600" }]}>
                      Use "{citySearch.trim()}" as custom city/locality
                    </Text>
                    <CheckCircleIcon color={theme.primary} size={16} />
                  </Pressable>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // ==========================================
  // RENDER: STEP 2: PROFILE SELFIE
  // ==========================================
  if (currentMode === "step2") {
    return (
      <View style={[styles.safeArea, { backgroundColor: theme.surface, paddingTop: topInset }]}>
        <RNStatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.surface} />
        <View style={styles.topHeader}>
          <Pressable onPress={() => setCurrentMode("overview")} style={styles.backIconButton} hitSlop={12}>
            <ArrowLeftIcon color={theme.textPrimary} size={22} />
          </Pressable>
          <View style={styles.headerCenterCol}>
            <Text style={[styles.topHeaderTitle, { color: theme.textPrimary }]}>
              Step 2: Profile Selfie
            </Text>
            <Text style={[styles.headerStepCounter, { color: theme.textMuted }]}>
              Step 2 of 5 • 40% Completed
            </Text>
          </View>
          <Pressable onPress={handleDoLater} style={styles.doLaterBtn}>
            <Text style={[styles.headerLaterText, { color: theme.primary }]}>Do Later</Text>
          </Pressable>
        </View>

        {/* Progress Bar Track */}
        <View style={[styles.stepProgressBarTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#E2E8F0" }]}>
          <View style={[styles.stepProgressBarFill, { width: "40%", backgroundColor: theme.primary }]} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { backgroundColor: theme.background }]}
          showsVerticalScrollIndicator={false}
        >
          <SelfieCaptureView
            existingUrl={kycData?.selfie_url}
            previewUrl={kycData?.selfie_view_url}
            onSaved={(savedKey, localUri) => {
              setSelfieUrl(savedKey);
              if (localUri) setSelfieLocalUri(localUri);
            }}
          />

          <View style={styles.wizardNavRow}>
            <Pressable
              onPress={() => setCurrentMode("overview")}
              style={[styles.secondaryCtaBtn, { borderColor: theme.border, flex: 1 }]}
            >
              <Text style={[styles.secondaryCtaText, { color: theme.textSecondary }]}>
                Overview
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (!selfieUrl && !kycData?.selfie_url) {
                  Alert.alert("Selfie Required", "Please capture and save your profile selfie photo.");
                  return;
                }
                setCurrentMode("step3");
                setStep3Sub(1);
              }}
              style={[styles.primaryCtaBtn, { backgroundColor: theme.primary, flex: 2 }]}
            >
              <Text style={styles.primaryCtaText}>Next: Documents →</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ==========================================
  // RENDER: STEP 3: 4 CORE DOCUMENTS
  // ==========================================
  if (currentMode === "step3") {
    return (
      <View style={[styles.safeArea, { backgroundColor: theme.surface, paddingTop: topInset }]}>
        <RNStatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.surface} />
        <View style={styles.topHeader}>
          <Pressable
            onPress={() => setCurrentMode("overview")}
            style={styles.backIconButton}
            hitSlop={12}
          >
            <ArrowLeftIcon color={theme.textPrimary} size={22} />
          </Pressable>
          <View style={styles.headerCenterCol}>
            <Text style={[styles.topHeaderTitle, { color: theme.textPrimary }]}>
              Step 3: Documents ({step3Sub}/4)
            </Text>
            <Text style={[styles.headerStepCounter, { color: theme.textMuted }]}>
              Step 3 of 5 • {40 + step3Sub * 5}% Completed
            </Text>
          </View>
          <Pressable onPress={handleDoLater} style={styles.doLaterBtn}>
            <Text style={[styles.headerLaterText, { color: theme.primary }]}>Do Later</Text>
          </Pressable>
        </View>

        {/* Progress Bar Track */}
        <View style={[styles.stepProgressBarTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#E2E8F0" }]}>
          <View style={[styles.stepProgressBarFill, { width: `${40 + step3Sub * 5}%`, backgroundColor: theme.primary }]} />
        </View>

        {/* Sub-step Segmented Indicator */}
        <View style={[styles.subStepTracker, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
          <Pressable onPress={() => setStep3Sub(1)} style={[styles.subStepPill, step3Sub === 1 && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}>
            <Text style={[styles.subStepLabel, { color: step3Sub === 1 ? theme.primary : theme.textMuted }]}>
              3.1 Licence
            </Text>
          </Pressable>
          <Pressable onPress={() => setStep3Sub(2)} style={[styles.subStepPill, step3Sub === 2 && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}>
            <Text style={[styles.subStepLabel, { color: step3Sub === 2 ? theme.primary : theme.textMuted }]}>
              3.2 Identity
            </Text>
          </Pressable>
          <Pressable onPress={() => setStep3Sub(3)} style={[styles.subStepPill, step3Sub === 3 && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}>
            <Text style={[styles.subStepLabel, { color: step3Sub === 3 ? theme.primary : theme.textMuted }]}>
              3.3 PAN Card
            </Text>
          </Pressable>
          <Pressable onPress={() => setStep3Sub(4)} style={[styles.subStepPill, step3Sub === 4 && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}>
            <Text style={[styles.subStepLabel, { color: step3Sub === 4 ? theme.primary : theme.textMuted }]}>
              3.4 PCC *
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { backgroundColor: theme.background }]}
          showsVerticalScrollIndicator={false}
        >
          {/* SUB-STEP 3.1: DRIVING LICENCE */}
          {step3Sub === 1 && (
            <View style={[styles.formCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.cardHeading, { color: theme.textPrimary }]}>
                Driving Licence (DL)
              </Text>
              <Text style={[styles.cardSubheading, { color: theme.textSecondary }]}>
                Upload clear front and back photos of your valid commercial or transport Driving Licence.
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>Licence Number *</Text>
                <TextInput
                  value={dlNumber}
                  onChangeText={setDlNumber}
                  placeholder="e.g. KL-07-20190012345"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="characters"
                  style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>Expiry Date (DD/MM/YYYY)</Text>
                <TextInput
                  value={dlExpiry}
                  onChangeText={(val) => setDlExpiry(maskIndianDateInput(val))}
                  keyboardType="numeric"
                  maxLength={10}
                  placeholder="DD/MM/YYYY (e.g. 31/12/2030)"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
                />
              </View>

              <DocumentUploadSlot
                label="Licence Front Photo"
                slotName="dl_front"
                existingUrl={dlFrontUrl}
                previewUrl={getDoc("driving_licence")?.front_view_url}
                required
                onUploaded={(key, uri) => {
                  setDlFrontUrl(key);
                  setDlFrontLocalUri(uri);
                }}
              />

              <DocumentUploadSlot
                label="Licence Back Photo"
                slotName="dl_back"
                existingUrl={dlBackUrl}
                previewUrl={getDoc("driving_licence")?.back_view_url}
                onUploaded={(key, uri) => {
                  setDlBackUrl(key);
                  setDlBackLocalUri(uri);
                }}
              />

              {/* Licensed Vehicle Categories */}
              <View style={styles.fieldGroup}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>Licensed Vehicle Categories *</Text>
                  <View style={[styles.genderPill, { backgroundColor: isDark ? "rgba(80,85,247,0.15)" : theme.primaryContainer, borderColor: theme.primary, paddingHorizontal: 8, paddingVertical: 3 }]}>
                    <Text style={{ fontSize: 11, fontWeight: "700", color: theme.primary }}>
                      {dlCategories.length} of 4 Selected
                    </Text>
                  </View>
                </View>
                <Text style={[styles.cardSubheading, { color: theme.textSecondary, marginBottom: 12 }]}>
                  Select all vehicle categories endorsed on your Driving Licence.
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                  {[
                    { value: "car", label: "Car", code: "LMV", emoji: "🚗", description: "Light Motor Vehicle" },
                    { value: "bike", label: "Bike", code: "MCWG", emoji: "🏍️", description: "Motorcycle with Gear" },
                    { value: "heavy_vehicle", label: "Heavy Vehicle", code: "HMV", emoji: "🚛", description: "Commercial / Transport" },
                    { value: "three_wheeler", label: "Three Wheeler", code: "3W", emoji: "🛺", description: "Auto Rickshaw / 3W" },
                  ].map((cat) => {
                    const isSelected = dlCategories.includes(cat.value);
                    return (
                      <Pressable
                        key={cat.value}
                        onPress={() => {
                          if (isSelected) {
                            if (dlCategories.length > 1) {
                              setDlCategories(dlCategories.filter((c) => c !== cat.value));
                            }
                          } else {
                            setDlCategories([...dlCategories, cat.value]);
                          }
                        }}
                        style={[
                          {
                            width: "47%",
                            borderRadius: 14,
                            borderWidth: isSelected ? 2 : 1,
                            borderColor: isSelected ? theme.primary : theme.border,
                            backgroundColor: isSelected
                              ? isDark ? "rgba(80,85,247,0.15)" : theme.primaryContainer
                              : isDark ? theme.surfaceElevated : theme.surfaceContainer,
                            padding: 12,
                            position: "relative",
                          },
                        ]}
                      >
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                          <Text style={{ fontSize: 22 }}>{cat.emoji}</Text>
                          <View style={[{
                            paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6,
                            backgroundColor: isSelected ? theme.primary : isDark ? "rgba(255,255,255,0.1)" : "#E2E8F0",
                          }]}>
                            <Text style={{ fontSize: 10, fontWeight: "700", color: isSelected ? "#FFFFFF" : theme.textSecondary }}>
                              {cat.code}
                            </Text>
                          </View>
                        </View>
                        <Text style={{ fontSize: 14, fontWeight: "700", color: isSelected ? theme.primary : theme.textPrimary, marginTop: 6 }}>
                          {cat.label}
                        </Text>
                        <Text style={{ fontSize: 11, color: theme.textSecondary, marginTop: 2 }}>{cat.description}</Text>
                        {isSelected && (
                          <View style={{
                            position: "absolute", bottom: 10, right: 10,
                            width: 20, height: 20, borderRadius: 10,
                            backgroundColor: theme.primary,
                            alignItems: "center", justifyContent: "center",
                          }}>
                            <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "700" }}>✓</Text>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.wizardNavRow}>
                <Pressable
                  onPress={() => setCurrentMode("overview")}
                  style={[styles.secondaryCtaBtn, { borderColor: theme.border, flex: 1 }]}
                >
                  <Text style={[styles.secondaryCtaText, { color: theme.textSecondary }]}>
                    Overview
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveSubDl}
                  style={[styles.primaryCtaBtn, { backgroundColor: theme.primary, flex: 2 }]}
                >
                  <Text style={styles.primaryCtaText}>Save & Next: Identity Card →</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* SUB-STEP 3.2: IDENTITY CARD (Aadhaar / Voter) */}
          {step3Sub === 2 && (
            <View style={[styles.formCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.cardHeading, { color: theme.textPrimary }]}>
                Government Identity Proof
              </Text>
              <Text style={[styles.cardSubheading, { color: theme.textSecondary }]}>
                Choose either Aadhaar Card or Voter ID card.
              </Text>

              {/* ID Type Toggle */}
              <View style={styles.genderRow}>
                <Pressable
                  onPress={() => setIdSubType("aadhaar")}
                  style={[
                    styles.genderPill,
                    idSubType === "aadhaar"
                      ? { backgroundColor: theme.primary, borderColor: theme.primary }
                      : { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.genderPillText, { color: idSubType === "aadhaar" ? "#FFFFFF" : theme.textPrimary }]}>
                    Aadhaar Card
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setIdSubType("voter_id")}
                  style={[
                    styles.genderPill,
                    idSubType === "voter_id"
                      ? { backgroundColor: theme.primary, borderColor: theme.primary }
                      : { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.genderPillText, { color: idSubType === "voter_id" ? "#FFFFFF" : theme.textPrimary }]}>
                    Voter ID Card
                  </Text>
                </Pressable>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>
                  {idSubType === "aadhaar" ? "Aadhaar Number (12 Digits) *" : "Voter ID Number *"}
                </Text>
                <TextInput
                  value={idNumber}
                  onChangeText={setIdNumber}
                  placeholder={idSubType === "aadhaar" ? "XXXX-XXXX-XXXX" : "e.g. ABC1234567"}
                  placeholderTextColor={theme.textMuted}
                  style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
                />
              </View>

              <DocumentUploadSlot
                label={`${idSubType === "aadhaar" ? "Aadhaar" : "Voter ID"} Front Photo`}
                slotName="id_front"
                existingUrl={idFrontUrl}
                previewUrl={getDoc("identity_card")?.front_view_url}
                required
                onUploaded={(key, uri) => {
                  setIdFrontUrl(key);
                  setIdFrontLocalUri(uri);
                }}
              />

              <DocumentUploadSlot
                label={`${idSubType === "aadhaar" ? "Aadhaar" : "Voter ID"} Back Photo`}
                slotName="id_back"
                existingUrl={idBackUrl}
                previewUrl={getDoc("identity_card")?.back_view_url}
                onUploaded={(key, uri) => {
                  setIdBackUrl(key);
                  setIdBackLocalUri(uri);
                }}
              />

              <View style={styles.wizardNavRow}>
                <Pressable
                  onPress={() => setStep3Sub(1)}
                  style={[styles.secondaryCtaBtn, { borderColor: theme.border, flex: 1 }]}
                >
                  <Text style={[styles.secondaryCtaText, { color: theme.textSecondary }]}>
                    ← Licence
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveSubId}
                  style={[styles.primaryCtaBtn, { backgroundColor: theme.primary, flex: 2 }]}
                >
                  <Text style={styles.primaryCtaText}>Save & Next: PAN Card →</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* SUB-STEP 3.3: PAN CARD */}
          {step3Sub === 3 && (
            <View style={[styles.formCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.cardHeading, { color: theme.textPrimary }]}>
                PAN Card Details
              </Text>
              <Text style={[styles.cardSubheading, { color: theme.textSecondary }]}>
                Permanent Account Number (PAN) is required for TDS and fleet payout settlements.
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>PAN Number (10 Alphanumeric) *</Text>
                <TextInput
                  value={panNumber}
                  onChangeText={setPanNumber}
                  placeholder="ABCDE1234F"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="characters"
                  maxLength={10}
                  style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
                />
              </View>

              <DocumentUploadSlot
                label="PAN Card Front Photo"
                slotName="pan_front"
                existingUrl={panFrontUrl}
                previewUrl={getDoc("pan_card")?.front_view_url}
                required
                onUploaded={(key, uri) => {
                  setPanFrontUrl(key);
                  setPanFrontLocalUri(uri);
                }}
              />

              <View style={styles.wizardNavRow}>
                <Pressable
                  onPress={() => setStep3Sub(2)}
                  style={[styles.secondaryCtaBtn, { borderColor: theme.border, flex: 1 }]}
                >
                  <Text style={[styles.secondaryCtaText, { color: theme.textSecondary }]}>
                    ← Identity
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveSubPan}
                  style={[styles.primaryCtaBtn, { backgroundColor: theme.primary, flex: 2 }]}
                >
                  <Text style={styles.primaryCtaText}>Save & Next: PCC →</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* SUB-STEP 3.4: POLICE CLEARANCE CERTIFICATE (PCC) */}
          {step3Sub === 4 && (
            <View style={[styles.formCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.pccRequiredHeader}>
                <PoliceBadgeIcon color={theme.danger} size={24} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardHeading, { color: theme.textPrimary }]}>
                    Police Clearance Certificate (PCC)
                  </Text>
                  <Text style={[styles.pccMandatoryBadge, { color: theme.danger }]}>
                    * STRICTLY MANDATORY FOR FLEET SAFETY
                  </Text>
                </View>
              </View>
              <Text style={[styles.cardSubheading, { color: theme.textSecondary }]}>
                Upload your official Police Clearance Certificate or Verification Report issued within the last 12 months.
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>PCC Reference / Certificate Number</Text>
                <TextInput
                  value={pccNumber}
                  onChangeText={setPccNumber}
                  placeholder="e.g. PCC-2025-KL-89912"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>Issue Date (DD/MM/YYYY)</Text>
                <TextInput
                  value={pccIssueDate}
                  onChangeText={(val) => setPccIssueDate(maskIndianDateInput(val))}
                  keyboardType="numeric"
                  maxLength={10}
                  placeholder="DD/MM/YYYY (e.g. 15/01/2025)"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
                />
              </View>

              <DocumentUploadSlot
                label="Police Clearance Certificate (PCC) Document / Photo"
                slotName="pcc_front"
                existingUrl={pccFrontUrl}
                previewUrl={getDoc("police_clearance")?.front_view_url}
                required
                onUploaded={(key, uri) => {
                  setPccFrontUrl(key);
                  setPccFrontLocalUri(uri);
                }}
              />

              <View style={styles.wizardNavRow}>
                <Pressable
                  onPress={() => setStep3Sub(3)}
                  style={[styles.secondaryCtaBtn, { borderColor: theme.border, flex: 1 }]}
                >
                  <Text style={[styles.secondaryCtaText, { color: theme.textSecondary }]}>
                    ← PAN Card
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveSubPcc}
                  style={[styles.primaryCtaBtn, { backgroundColor: theme.primary, flex: 2 }]}
                >
                  <Text style={styles.primaryCtaText}>Save & Next: Nominee →</Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  // ==========================================
  // RENDER: STEP 4: NOMINEE DETAILS
  // ==========================================
  if (currentMode === "step4") {
    return (
      <View style={[styles.safeArea, { backgroundColor: theme.surface, paddingTop: topInset }]}>
        <RNStatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.surface} />
        <View style={styles.topHeader}>
          <Pressable onPress={() => setCurrentMode("overview")} style={styles.backIconButton} hitSlop={12}>
            <ArrowLeftIcon color={theme.textPrimary} size={22} />
          </Pressable>
          <View style={styles.headerCenterCol}>
            <Text style={[styles.topHeaderTitle, { color: theme.textPrimary }]}>
              Step 4: Nominee & Emergency Contact
            </Text>
            <Text style={[styles.headerStepCounter, { color: theme.textMuted }]}>
              Step 4 of 5 • 80% Completed
            </Text>
          </View>
          <Pressable onPress={handleDoLater} style={styles.doLaterBtn}>
            <Text style={[styles.headerLaterText, { color: theme.primary }]}>Do Later</Text>
          </Pressable>
        </View>

        {/* Progress Bar Track */}
        <View style={[styles.stepProgressBarTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#E2E8F0" }]}>
          <View style={[styles.stepProgressBarFill, { width: "80%", backgroundColor: theme.primary }]} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { backgroundColor: theme.background }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.formCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.nomineeHeaderRow}>
              <NomineeIcon color={theme.primary} size={24} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardHeading, { color: theme.textPrimary }]}>
                  Emergency & Nominee Record
                </Text>
                <Text style={[styles.cardSubheading, { color: theme.textSecondary }]}>
                  Required for accidental driver insurance and 24/7 emergency dispatch coverage.
                </Text>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>Nominee Full Name *</Text>
              <TextInput
                value={nomineeName}
                onChangeText={setNomineeName}
                placeholder="Full legal name of nominee"
                placeholderTextColor={theme.textMuted}
                style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>Relationship *</Text>
              <View style={styles.genderRow}>
                {["Spouse", "Parent", "Sibling", "Child", "Other"].map((rel) => (
                  <Pressable
                    key={rel}
                    onPress={() => setNomineeRelationship(rel)}
                    style={[
                      styles.genderPill,
                      nomineeRelationship === rel
                        ? { backgroundColor: theme.primary, borderColor: theme.primary }
                        : { backgroundColor: theme.surface, borderColor: theme.border },
                    ]}
                  >
                    <Text
                      style={[
                        styles.genderPillText,
                        { color: nomineeRelationship === rel ? "#FFFFFF" : theme.textPrimary },
                      ]}
                    >
                      {rel}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>
                Nominee Contact Number / Mobile *
              </Text>
              <View style={[styles.phoneInputRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={[styles.countryCodeBadge, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#F1F5F9" }]}>
                  <Text style={[styles.countryCodeText, { color: theme.textPrimary }]}>🇮🇳 +91</Text>
                </View>
                <TextInput
                  value={nomineePhone}
                  onChangeText={(val) => {
                    const cleaned = val.replace(/\D/g, "").slice(0, 10);
                    setNomineePhone(cleaned);
                  }}
                  keyboardType="phone-pad"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.phoneInputField, { color: theme.textPrimary }]}
                />
              </View>
              <Text style={[styles.fieldHelper, { color: theme.textMuted }]}>
                Designated emergency contact for fleet operations & insurance records
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>Nominee DOB (DD/MM/YYYY)</Text>
              <TextInput
                value={nomineeDob}
                onChangeText={(val) => setNomineeDob(maskIndianDateInput(val))}
                keyboardType="numeric"
                maxLength={10}
                placeholder="DD/MM/YYYY (e.g. 12/04/1998)"
                placeholderTextColor={theme.textMuted}
                style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
              />
            </View>

            <DocumentUploadSlot
              label="Nominee Government ID Proof (Aadhaar / Voter ID)"
              slotName="nominee_id"
              existingUrl={nomineeIdUrl}
              previewUrl={kycData?.nominee_id_view_url}
              onUploaded={(key, uri) => {
                setNomineeIdUrl(key);
                setNomineeIdLocalUri(uri);
              }}
            />
          </View>

          <View style={styles.wizardNavRow}>
            <Pressable
              onPress={() => setCurrentMode("overview")}
              style={[styles.secondaryCtaBtn, { borderColor: theme.border, flex: 1 }]}
            >
              <Text style={[styles.secondaryCtaText, { color: theme.textSecondary }]}>
                Overview
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSaveNominee}
              style={[styles.primaryCtaBtn, { backgroundColor: theme.primary, flex: 2 }]}
            >
              <Text style={styles.primaryCtaText}>Save & Proceed to Review →</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ==========================================
  // RENDER: STEP 5: REVIEW & FINAL SUBMISSION
  // ==========================================
  const isRejected = kycData?.status === "rejected";
  const isUnderReview = kycData?.status === "under_review";
  const isActive = kycData?.status === "active";
  // Under review drivers are strictly locked (read-only view of submitted dossier).
  // Active drivers can view all documents and tap Edit to update their records.
  const isLocked = isUnderReview;

  return (
    <View style={[styles.safeArea, { backgroundColor: theme.surface, paddingTop: topInset }]}>
      <RNStatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.surface} />
      <View style={styles.topHeader}>
        <Pressable onPress={() => setCurrentMode("overview")} style={styles.backIconButton} hitSlop={12}>
          <ArrowLeftIcon color={theme.textPrimary} size={22} />
        </Pressable>
        <View style={styles.headerCenterCol}>
          <Text style={[styles.topHeaderTitle, { color: theme.textPrimary }]}>
            {isUnderReview
              ? "Submitted KYC Dossier"
              : isActive
              ? "Approved KYC Dossier"
              : "Step 5: Review & Submit"}
          </Text>
          <Text style={[styles.headerStepCounter, { color: theme.textMuted }]}>
            {isUnderReview
              ? "Status: ⏳ Under Admin Review"
              : isActive
              ? "Status: ✓ Verified & Active"
              : "Step 5 of 5 • 100% Completed"}
          </Text>
        </View>
        <Pressable onPress={handleDoLater} style={styles.doLaterBtn}>
          <Text style={[styles.headerLaterText, { color: theme.primary }]}>
            {isLocked ? "Close" : "Do Later"}
          </Text>
        </Pressable>
      </View>

      {/* Progress Bar Track */}
      <View style={[styles.stepProgressBarTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#E2E8F0" }]}>
        <View
          style={[
            styles.stepProgressBarFill,
            { width: "100%", backgroundColor: isUnderReview ? "#D97706" : theme.success },
          ]}
        />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { backgroundColor: theme.background }]}
        showsVerticalScrollIndicator={false}
      >
        {isUnderReview ? (
          <View
            style={[
              styles.reviewBanner,
              { backgroundColor: isDark ? "rgba(245, 158, 11, 0.15)" : "#FEF3C7", borderColor: "#F59E0B", borderWidth: 1 },
            ]}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <InfoCircleIcon color="#D97706" size={20} />
              <Text style={[styles.reviewBannerTitle, { color: "#D97706" }]}>
                Dossier Submitted & Under Review
              </Text>
            </View>
            <Text style={[styles.reviewBannerSub, { color: theme.textPrimary }]}>
              All 5 onboarding verification steps and official documents have been received by fleet operations. Your file is undergoing verification. You can inspect all submitted photos below in full screen.
            </Text>
          </View>
        ) : isActive ? (
          <View
            style={[
              styles.reviewBanner,
              {
                backgroundColor: isDark ? "rgba(16, 185, 129, 0.12)" : "#ECFDF5",
                borderColor: isDark ? "rgba(16, 185, 129, 0.45)" : "#6EE7B7",
                borderWidth: 1.5,
              },
            ]}
          >
            {/* Top accent bar */}
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 3,
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
                backgroundColor: theme.success,
                opacity: 0.85,
              }}
            />
            {/* Icon + Title row */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: isDark ? "rgba(16, 185, 129, 0.2)" : "rgba(16, 185, 129, 0.15)",
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1.5,
                  borderColor: isDark ? "rgba(16, 185, 129, 0.4)" : "#6EE7B7",
                }}
              >
                <CheckCircleIcon color={theme.success} size={24} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.reviewBannerTitle, { color: theme.success }]}>
                  KYC Dossier Verified
                </Text>
                <Text style={{ fontSize: 11, fontWeight: "600", color: isDark ? "rgba(16,185,129,0.75)" : "#059669", marginTop: 1 }}>
                  ✓ All 5 steps approved by dispatch
                </Text>
              </View>
            </View>
            {/* Divider */}
            <View
              style={{
                height: 1,
                backgroundColor: isDark ? "rgba(16, 185, 129, 0.2)" : "rgba(16, 185, 129, 0.25)",
                marginVertical: 4,
              }}
            />
            {/* Body text */}
            <Text style={[styles.reviewBannerSub, { color: isDark ? "rgba(255,255,255,0.75)" : "#374151" }]}>
              Your KYC records are approved and your account is active. You may view your personal details or documents anytime. If you modify and resubmit any document, your dossier will re-enter the under review stage for fleet verification.
            </Text>
          </View>
        ) : (
          <View style={styles.reviewBanner}>
            <Text style={[styles.reviewBannerTitle, { color: theme.textPrimary }]}>
              Verify Entered Information
            </Text>
            <Text style={[styles.reviewBannerSub, { color: theme.textSecondary }]}>
              Please verify all details and uploaded document photos before final compliance submission. Tap any photo thumbnail to inspect in full screen or tap "Edit" to make corrections.
            </Text>
          </View>
        )}

        {/* Section 1 Review: Personal Details */}
        <View style={[styles.reviewCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.reviewCardHeader}>
            <Text style={[styles.reviewSectionTitle, { color: theme.textPrimary }]}>
              1. Personal Details
            </Text>
            {!isLocked && (
              <Pressable onPress={() => setCurrentMode("step1")} style={styles.editBtn}>
                <Text style={[styles.editBtnText, { color: theme.primary }]}>Edit</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.reviewGrid}>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Full Legal Name:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{name || "—"}</Text>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Mobile Phone:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{phone || "—"}</Text>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Email Address:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{email || "—"}</Text>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Date of Birth:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>
              {dobIndian || "—"} {dobIndian && validateDateAndAge(dobIndian).age ? `(${validateDateAndAge(dobIndian).age} yrs)` : ""}
            </Text>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Gender:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>
              {gender ? gender.charAt(0).toUpperCase() + gender.slice(1) : "—"}
            </Text>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Location / Address:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>
              {[selectedCity && selectedCity !== selectedDistrict ? selectedCity : null, selectedDistrict, selectedState].filter(Boolean).join(", ") + (pincode ? ` - ${pincode}` : "") || "—"}
            </Text>
          </View>
        </View>

        {/* Section 2 Review: Profile Selfie */}
        {(() => {
          const resolvedSelfie = selfieLocalUri || kycData?.selfie_view_url || (selfieUrl && selfieUrl.startsWith("http") ? selfieUrl : null);
          return (
            <View style={[styles.reviewCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.reviewCardHeader}>
                <Text style={[styles.reviewSectionTitle, { color: theme.textPrimary }]}>
                  2. Profile Selfie
                </Text>
                {!isLocked && (
                  <Pressable onPress={() => setCurrentMode("step2")} style={styles.editBtn}>
                    <Text style={[styles.editBtnText, { color: theme.primary }]}>Edit</Text>
                  </Pressable>
                )}
              </View>
              {resolvedSelfie ? (
                <View style={styles.reviewSelfieCard}>
                  <Pressable
                    onPress={() => setFullscreenImage({ uri: resolvedSelfie, title: "Driver Profile Selfie" })}
                    style={({ pressed }) => [
                      styles.reviewSelfiePressable,
                      { borderColor: theme.border },
                      pressed && { opacity: 0.88 },
                    ]}
                  >
                    <Image source={{ uri: resolvedSelfie }} style={styles.reviewSelfieImg} resizeMode="cover" />
                    <View style={styles.reviewThumbnailBadge}>
                      <EyeIcon color="#FFFFFF" size={12} />
                      <Text style={styles.reviewThumbnailBadgeText}>Enlarge</Text>
                    </View>
                  </Pressable>
                  <View style={styles.reviewSelfieDetails}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <CheckCircleIcon color={theme.success} size={16} />
                      <Text style={[styles.reviewVal, { color: theme.success, fontWeight: "700" }]}>
                        Live Selfie Uploaded
                      </Text>
                    </View>
                    <Text style={[styles.reviewKey, { color: theme.textMuted, fontSize: 12 }]}>
                      Biometric driver face photo captured via front camera. Tap photo to enlarge.
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={[styles.miniSelfieCircle, { borderColor: theme.danger }]}>
                    <CameraIcon color={theme.danger} size={20} />
                  </View>
                  <Text style={[styles.reviewVal, { color: theme.danger, fontWeight: "600" }]}>
                    ⚠️ Live Selfie Not Uploaded
                  </Text>
                </View>
              )}
            </View>
          );
        })()}

        {/* Section 3 Review: Verification Documents */}
        {(() => {
          const resolvedDlFront = dlFrontLocalUri || getDoc("driving_licence")?.front_view_url || (dlFrontUrl && dlFrontUrl.startsWith("http") ? dlFrontUrl : null);
          const resolvedDlBack = dlBackLocalUri || getDoc("driving_licence")?.back_view_url || (dlBackUrl && dlBackUrl.startsWith("http") ? dlBackUrl : null);
          const resolvedIdFront = idFrontLocalUri || getDoc("identity_card")?.front_view_url || (idFrontUrl && idFrontUrl.startsWith("http") ? idFrontUrl : null);
          const resolvedIdBack = idBackLocalUri || getDoc("identity_card")?.back_view_url || (idBackUrl && idBackUrl.startsWith("http") ? idBackUrl : null);
          const resolvedPanFront = panFrontLocalUri || getDoc("pan_card")?.front_view_url || (panFrontUrl && panFrontUrl.startsWith("http") ? panFrontUrl : null);
          const resolvedPccFront = pccFrontLocalUri || getDoc("police_clearance")?.front_view_url || (pccFrontUrl && pccFrontUrl.startsWith("http") ? pccFrontUrl : null);

          return (
            <View style={[styles.reviewCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.reviewCardHeader}>
                <Text style={[styles.reviewSectionTitle, { color: theme.textPrimary }]}>
                  3. Verification Documents
                </Text>
                {!isLocked && (
                  <Pressable onPress={() => { setCurrentMode("step3"); setStep3Sub(1); }} style={styles.editBtn}>
                    <Text style={[styles.editBtnText, { color: theme.primary }]}>Edit</Text>
                  </Pressable>
                )}
              </View>

              {/* 3.1 Driving Licence */}
              <View style={styles.reviewDocSection}>
                <View style={styles.reviewDocBadgeRow}>
                  <Text style={[styles.reviewDocTitle, { color: theme.textPrimary }]}>• Driving Licence (DL)</Text>
                  <Text style={[styles.docItemNum, { color: theme.textSecondary }]}>
                    {dlNumber ? `No: ${dlNumber}` : "Not entered"}
                  </Text>
                </View>
                <View style={styles.reviewGrid}>
                  <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Expiry Date:</Text>
                  <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{dlExpiry || "—"}</Text>
                  <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Categories:</Text>
                  <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>
                    {dlCategories && dlCategories.length > 0 ? dlCategories.map(c => c.toUpperCase()).join(", ") : "CAR"}
                  </Text>
                </View>

                {/* DL Photo Thumbnails */}
                <View style={styles.reviewPhotoRow}>
                  <View style={styles.reviewPhotoCol}>
                    <Pressable
                      onPress={() => resolvedDlFront && setFullscreenImage({ uri: resolvedDlFront, title: "Driving Licence (Front Photo)" })}
                      style={[styles.reviewDocThumb, { borderColor: theme.border }]}
                      disabled={!resolvedDlFront}
                    >
                      {resolvedDlFront ? (
                        <>
                          <Image source={{ uri: resolvedDlFront }} style={styles.reviewThumbImg} resizeMode="cover" />
                          <View style={styles.reviewThumbZoomBadge}>
                            <EyeIcon color="#FFFFFF" size={11} />
                            <Text style={styles.reviewThumbZoomText}>Enlarge</Text>
                          </View>
                          <View style={styles.reviewThumbLabelBar}>
                            <Text style={styles.reviewThumbLabelText}>DL Front</Text>
                          </View>
                        </>
                      ) : (
                        <View style={styles.reviewThumbEmpty}>
                          <Text style={[styles.reviewThumbEmptyText, { color: theme.textMuted }]}>No front photo</Text>
                        </View>
                      )}
                    </Pressable>
                  </View>

                  <View style={styles.reviewPhotoCol}>
                    <Pressable
                      onPress={() => resolvedDlBack && setFullscreenImage({ uri: resolvedDlBack, title: "Driving Licence (Back Photo)" })}
                      style={[styles.reviewDocThumb, { borderColor: theme.border }]}
                      disabled={!resolvedDlBack}
                    >
                      {resolvedDlBack ? (
                        <>
                          <Image source={{ uri: resolvedDlBack }} style={styles.reviewThumbImg} resizeMode="cover" />
                          <View style={styles.reviewThumbZoomBadge}>
                            <EyeIcon color="#FFFFFF" size={11} />
                            <Text style={styles.reviewThumbZoomText}>Enlarge</Text>
                          </View>
                          <View style={styles.reviewThumbLabelBar}>
                            <Text style={styles.reviewThumbLabelText}>DL Back</Text>
                          </View>
                        </>
                      ) : (
                        <View style={styles.reviewThumbEmpty}>
                          <Text style={[styles.reviewThumbEmptyText, { color: theme.textMuted }]}>No back photo</Text>
                        </View>
                      )}
                    </Pressable>
                  </View>
                </View>
              </View>

              {/* 3.2 Government Identity Proof */}
              <View style={styles.reviewDocSection}>
                <View style={styles.reviewDocBadgeRow}>
                  <Text style={[styles.reviewDocTitle, { color: theme.textPrimary }]}>
                    • {idSubType === "aadhaar" ? "Aadhaar Card" : "Voter ID Card"}
                  </Text>
                  <Text style={[styles.docItemNum, { color: theme.textSecondary }]}>
                    {idNumber ? `No: ${idNumber}` : "Not entered"}
                  </Text>
                </View>

                {/* ID Photo Thumbnails */}
                <View style={styles.reviewPhotoRow}>
                  <View style={styles.reviewPhotoCol}>
                    <Pressable
                      onPress={() => resolvedIdFront && setFullscreenImage({ uri: resolvedIdFront, title: `${idSubType === "aadhaar" ? "Aadhaar" : "Voter ID"} (Front Photo)` })}
                      style={[styles.reviewDocThumb, { borderColor: theme.border }]}
                      disabled={!resolvedIdFront}
                    >
                      {resolvedIdFront ? (
                        <>
                          <Image source={{ uri: resolvedIdFront }} style={styles.reviewThumbImg} resizeMode="cover" />
                          <View style={styles.reviewThumbZoomBadge}>
                            <EyeIcon color="#FFFFFF" size={11} />
                            <Text style={styles.reviewThumbZoomText}>Enlarge</Text>
                          </View>
                          <View style={styles.reviewThumbLabelBar}>
                            <Text style={styles.reviewThumbLabelText}>ID Front</Text>
                          </View>
                        </>
                      ) : (
                        <View style={styles.reviewThumbEmpty}>
                          <Text style={[styles.reviewThumbEmptyText, { color: theme.textMuted }]}>No front photo</Text>
                        </View>
                      )}
                    </Pressable>
                  </View>

                  <View style={styles.reviewPhotoCol}>
                    <Pressable
                      onPress={() => resolvedIdBack && setFullscreenImage({ uri: resolvedIdBack, title: `${idSubType === "aadhaar" ? "Aadhaar" : "Voter ID"} (Back Photo)` })}
                      style={[styles.reviewDocThumb, { borderColor: theme.border }]}
                      disabled={!resolvedIdBack}
                    >
                      {resolvedIdBack ? (
                        <>
                          <Image source={{ uri: resolvedIdBack }} style={styles.reviewThumbImg} resizeMode="cover" />
                          <View style={styles.reviewThumbZoomBadge}>
                            <EyeIcon color="#FFFFFF" size={11} />
                            <Text style={styles.reviewThumbZoomText}>Enlarge</Text>
                          </View>
                          <View style={styles.reviewThumbLabelBar}>
                            <Text style={styles.reviewThumbLabelText}>ID Back</Text>
                          </View>
                        </>
                      ) : (
                        <View style={styles.reviewThumbEmpty}>
                          <Text style={[styles.reviewThumbEmptyText, { color: theme.textMuted }]}>No back photo</Text>
                        </View>
                      )}
                    </Pressable>
                  </View>
                </View>
              </View>

              {/* 3.3 PAN Card */}
              <View style={styles.reviewDocSection}>
                <View style={styles.reviewDocBadgeRow}>
                  <Text style={[styles.reviewDocTitle, { color: theme.textPrimary }]}>• PAN Card</Text>
                  <Text style={[styles.docItemNum, { color: theme.textSecondary }]}>
                    {panNumber ? `No: ${panNumber}` : "Not entered"}
                  </Text>
                </View>

                {/* PAN Photo Thumbnail */}
                <Pressable
                  onPress={() => resolvedPanFront && setFullscreenImage({ uri: resolvedPanFront, title: "PAN Card (Front Photo)" })}
                  style={[styles.reviewDocThumbSingle, { borderColor: theme.border }]}
                  disabled={!resolvedPanFront}
                >
                  {resolvedPanFront ? (
                    <>
                      <Image source={{ uri: resolvedPanFront }} style={styles.reviewThumbImg} resizeMode="cover" />
                      <View style={styles.reviewThumbZoomBadge}>
                        <EyeIcon color="#FFFFFF" size={11} />
                        <Text style={styles.reviewThumbZoomText}>Enlarge</Text>
                      </View>
                      <View style={styles.reviewThumbLabelBar}>
                        <Text style={styles.reviewThumbLabelText}>PAN Front Photo</Text>
                      </View>
                    </>
                  ) : (
                    <View style={styles.reviewThumbEmpty}>
                      <Text style={[styles.reviewThumbEmptyText, { color: theme.textMuted }]}>No PAN photo uploaded</Text>
                    </View>
                  )}
                </Pressable>
              </View>

              {/* 3.4 Police Clearance Certificate (PCC) */}
              <View style={styles.reviewDocSection}>
                <View style={styles.reviewDocBadgeRow}>
                  <Text style={[styles.reviewDocTitle, { color: theme.textPrimary }]}>
                    • Police Clearance Certificate (PCC) *
                  </Text>
                  <Text style={[styles.docItemNum, { color: resolvedPccFront ? theme.success : theme.danger, fontWeight: "600" }]}>
                    {resolvedPccFront ? "✓ Verified Upload" : "⚠️ MISSING (Required)"}
                  </Text>
                </View>
                <View style={styles.reviewGrid}>
                  <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Certificate No:</Text>
                  <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{pccNumber || "—"}</Text>
                  <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Issue Date:</Text>
                  <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{pccIssueDate || "—"}</Text>
                </View>

                {/* PCC Document Thumbnail */}
                <Pressable
                  onPress={() => resolvedPccFront && setFullscreenImage({ uri: resolvedPccFront, title: "Police Clearance Certificate (PCC)" })}
                  style={[styles.reviewDocThumbSingle, { borderColor: theme.border }]}
                  disabled={!resolvedPccFront}
                >
                  {resolvedPccFront ? (
                    <>
                      <Image source={{ uri: resolvedPccFront }} style={styles.reviewThumbImg} resizeMode="cover" />
                      <View style={styles.reviewThumbZoomBadge}>
                        <EyeIcon color="#FFFFFF" size={11} />
                        <Text style={styles.reviewThumbZoomText}>Enlarge</Text>
                      </View>
                      <View style={styles.reviewThumbLabelBar}>
                        <Text style={styles.reviewThumbLabelText}>PCC Official Document</Text>
                      </View>
                    </>
                  ) : (
                    <View style={styles.reviewThumbEmpty}>
                      <Text style={[styles.reviewThumbEmptyText, { color: theme.danger }]}>⚠️ PCC document missing</Text>
                    </View>
                  )}
                </Pressable>
              </View>
            </View>
          );
        })()}

        {/* Section 4 Review: Nominee Details */}
        {(() => {
          const resolvedNomineeId = nomineeIdLocalUri || kycData?.nominee_id_view_url || (nomineeIdUrl && nomineeIdUrl.startsWith("http") ? nomineeIdUrl : null);
          return (
            <View style={[styles.reviewCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={styles.reviewCardHeader}>
                <Text style={[styles.reviewSectionTitle, { color: theme.textPrimary }]}>
                  4. Nominee & Emergency Contact
                </Text>
                {!isLocked && (
                  <Pressable onPress={() => setCurrentMode("step4")} style={styles.editBtn}>
                    <Text style={[styles.editBtnText, { color: theme.primary }]}>Edit</Text>
                  </Pressable>
                )}
              </View>
              <View style={styles.reviewGrid}>
                <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Full Legal Name:</Text>
                <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{nomineeName || "—"}</Text>
                <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Relationship:</Text>
                <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{nomineeRelationship || "—"}</Text>
                <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Emergency Mobile:</Text>
                <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{nomineePhone ? `+91 ${nomineePhone}` : "—"}</Text>
                <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Date of Birth:</Text>
                <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{nomineeDob || "—"}</Text>
              </View>

              {/* Nominee ID Thumbnail */}
              {resolvedNomineeId && (
                <View style={{ marginTop: 10 }}>
                  <Text style={[styles.fieldSubLabel, { color: theme.textSecondary, marginBottom: 6 }]}>
                    Nominee Identity Proof Document:
                  </Text>
                  <Pressable
                    onPress={() => setFullscreenImage({ uri: resolvedNomineeId, title: "Nominee Government ID Proof" })}
                    style={[styles.reviewDocThumbSingle, { borderColor: theme.border }]}
                  >
                    <Image source={{ uri: resolvedNomineeId }} style={styles.reviewThumbImg} resizeMode="cover" />
                    <View style={styles.reviewThumbZoomBadge}>
                      <EyeIcon color="#FFFFFF" size={11} />
                      <Text style={styles.reviewThumbZoomText}>Enlarge</Text>
                    </View>
                    <View style={styles.reviewThumbLabelBar}>
                      <Text style={styles.reviewThumbLabelText}>Nominee ID Proof</Text>
                    </View>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })()}

        {/* Bottom Submission vs Status Card */}
        {isUnderReview ? (
          <View style={{ marginTop: 12, gap: 12 }}>
            <View
              style={[
                styles.declarationBox,
                {
                  backgroundColor: isDark ? "rgba(245, 158, 11, 0.12)" : "#FEF3C7",
                  borderColor: "#F59E0B",
                },
              ]}
            >
              <InfoCircleIcon color="#D97706" size={20} />
              <Text style={[styles.declarationText, { color: theme.textPrimary }]}>
                Dossier submission is complete and locked under review. Fleet operations typically completes verification within 24 hours. You will receive an SMS and push notification once your profile is approved.
              </Text>
            </View>
            <Pressable
              onPress={() => router.replace("/(main)/home")}
              style={[styles.primaryCtaBtn, { backgroundColor: "#D97706" }]}
            >
              <Text style={styles.primaryCtaText}>Return to Home Dashboard →</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {isActive && (
              <View
                style={[
                  styles.declarationBox,
                  {
                    backgroundColor: isDark ? "rgba(16, 185, 129, 0.12)" : "#D1FAE5",
                    borderColor: theme.success,
                    marginBottom: 8,
                  },
                ]}
              >
                <CheckCircleIcon color={theme.success} size={20} />
                <Text style={[styles.declarationText, { color: theme.textPrimary }]}>
                  Your profile is currently Active. If you edit and submit updated documents below, your profile will transition to the "Under Review" stage until admin dispatch verifies the changes.
                </Text>
              </View>
            )}

            {/* Truthfulness Declaration Checkbox */}
            <Pressable
              onPress={() => setDeclarationAgreed(!declarationAgreed)}
              style={[styles.declarationBox, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <View
                style={[
                  styles.checkboxBox,
                  {
                    borderColor: declarationAgreed ? theme.primary : theme.border,
                    backgroundColor: declarationAgreed ? theme.primary : "transparent",
                  },
                ]}
              >
                {declarationAgreed && <CheckCircleIcon color="#FFFFFF" size={14} />}
              </View>
              <Text style={[styles.declarationText, { color: theme.textPrimary }]}>
                I hereby declare that all uploaded documents and submitted details are authentic and belong to me.
                I understand that providing false documents will result in permanent suspension and legal reporting.
              </Text>
            </Pressable>

            {/* Final Submit Button */}
            <Pressable
              onPress={handleFinalSubmit}
              disabled={isSubmitting || !declarationAgreed}
              style={[
                styles.primaryCtaBtn,
                {
                  backgroundColor: declarationAgreed ? theme.primary : theme.border,
                  opacity: isSubmitting ? 0.7 : 1,
                },
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryCtaText}>
                  {isActive ? "Submit Updated Documents for Review →" : "Submit KYC Dossier for Verification"}
                </Text>
              )}
            </Pressable>

            {isActive && (
              <Pressable
                onPress={() => router.replace("/(main)/home")}
                style={[styles.secondaryCtaBtn, { borderColor: theme.border, marginTop: 8 }]}
              >
                <Text style={[styles.secondaryCtaText, { color: theme.textSecondary }]}>
                  Return to Home Dashboard
                </Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>

      {/* Full Screen Image Inspection Modal */}
      <FullScreenImageModal
        visible={!!fullscreenImage}
        imageUrl={fullscreenImage?.uri || null}
        title={fullscreenImage?.title}
        onClose={() => setFullscreenImage(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topHeader: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(150, 150, 150, 0.15)",
  },
  backIconButton: {
    padding: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenterCol: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    marginHorizontal: 8,
  },
  topHeaderTitle: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  headerStepCounter: {
    fontSize: 11,
    fontWeight: "500",
    marginTop: 2,
    textAlign: "center",
  },
  doLaterBtn: {
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  headerLaterText: {
    fontSize: 13,
    fontWeight: "600",
  },
  stepProgressBarTrack: {
    height: 4,
    width: "100%",
    overflow: "hidden",
  },
  stepProgressBarFill: {
    height: "100%",
    borderRadius: 2,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 4,
  },
  sectionIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  loadingCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingLabel: {
    fontSize: 13,
    fontWeight: "500",
  },
  rejectionBanner: {
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  bannerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  bannerMessage: {
    fontSize: 13,
    lineHeight: 18,
  },
  overviewHeroCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 20,
    marginBottom: 4,
  },
  introCard: {
    gap: 4,
  },
  introTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  introDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  stepsList: {
    gap: 8,
  },
  stepCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  stepNumCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: {
    fontWeight: "800",
    fontSize: 14,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: -0.1,
  },
  stepMeta: {
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  gatewayActions: {
    marginTop: 12,
    gap: 10,
  },
  primaryCtaBtn: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryCtaText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  secondaryCtaBtn: {
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryCtaText: {
    fontSize: 13,
    fontWeight: "600",
  },
  formCard: {
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
  },
  cardHeading: {
    fontSize: 16,
    fontWeight: "700",
  },
  cardSubheading: {
    fontSize: 12,
    lineHeight: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  labelWithBadge: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  lockedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  lockedPillText: {
    fontSize: 11,
    fontWeight: "500",
  },
  inputBox: {
    height: 46,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  inputBoxMultiline: {
    minHeight: 70,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    textAlignVertical: "top",
  },
  fieldHelper: {
    fontSize: 11,
  },
  genderRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  genderPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  genderPillText: {
    fontSize: 12,
    fontWeight: "600",
  },
  wizardNavRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  subStepTracker: {
    flexDirection: "row",
    borderBottomWidth: 1,
  },
  subStepPill: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  subStepLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  pccRequiredHeader: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  pccMandatoryBadge: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  nomineeHeaderRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    marginBottom: 4,
  },
  reviewBanner: {
    borderRadius: 16,
    padding: 18,
    gap: 10,
    overflow: "hidden",
  },
  reviewBannerTitle: {
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  reviewBannerSub: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  reviewCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  reviewCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  reviewSectionTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  editBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: "700",
  },
  reviewGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  reviewKey: {
    width: "30%",
    fontSize: 12,
  },
  reviewVal: {
    width: "65%",
    fontSize: 12,
    fontWeight: "600",
  },
  miniSelfieCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  docReviewList: {
    gap: 6,
  },
  docReviewItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  docItemTitle: {
    fontSize: 13,
    fontWeight: "600",
  },
  docItemNum: {
    fontSize: 12,
  },
  declarationBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  declarationText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  successContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 16,
  },
  successCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  successTitle: {
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
  },
  successSub: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  reviewStatusBox: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
    width: "100%",
  },
  reviewStatusTitle: {
    fontSize: 13,
    fontWeight: "800",
  },
  reviewStatusDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  standardBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  standardBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  inputBoxWithIcon: {
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  inputBoxInner: {
    flex: 1,
    fontSize: 14,
    marginLeft: 8,
  },
  ageFeedbackPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  ageFeedbackText: {
    fontSize: 11,
    fontWeight: "600",
  },
  addressSectionBox: {
    gap: 12,
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(150, 150, 150, 0.15)",
  },
  addressSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addressSectionTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  inFlagPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(234, 88, 12, 0.12)",
  },
  inFlagText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#EA580C",
  },
  subFieldGroup: {
    gap: 6,
  },
  fieldSubLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  twoColRow: {
    flexDirection: "row",
    gap: 10,
  },
  dropdownSelector: {
    height: 46,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dropdownSelectorText: {
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
    marginRight: 4,
  },
  pincodeValidPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  detectingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  detectingText: {
    fontSize: 11,
    fontWeight: "600",
  },
  detectedLocationBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 4,
  },
  detectedLocationText: {
    fontSize: 12,
    fontWeight: "600",
  },
  addressPreviewCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
    marginTop: 4,
  },
  previewHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  previewHeading: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  previewPinBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#4F46E5",
  },
  previewContentText: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  previewSubText: {
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "82%",
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  modalSearchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
  },
  chipsScroll: {
    maxHeight: 40,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  popularChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    marginRight: 8,
  },
  popularChipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  modalList: {
    paddingHorizontal: 16,
    maxHeight: 340,
  },
  modalListItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalListItemText: {
    fontSize: 14,
  },
  reviewSelfieCard: {
    flexDirection: "row",
    gap: 14,
    alignItems: "center",
    marginTop: 4,
  },
  reviewSelfiePressable: {
    width: 104,
    height: 126,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    position: "relative",
  },
  reviewSelfieImg: {
    width: "100%",
    height: "100%",
  },
  reviewThumbnailBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  reviewThumbnailBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  reviewSelfieDetails: {
    flex: 1,
    gap: 6,
  },
  inspectSmallBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  inspectSmallBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  reviewDocSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(150, 150, 150, 0.12)",
    gap: 6,
  },
  reviewDocBadgeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  reviewDocTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  reviewPhotoRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  reviewPhotoCol: {
    flex: 1,
  },
  reviewDocThumb: {
    height: 104,
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 1,
    position: "relative",
  },
  reviewDocThumbSingle: {
    height: 116,
    width: "65%",
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 1,
    position: "relative",
    marginTop: 6,
  },
  reviewThumbImg: {
    width: "100%",
    height: "100%",
  },
  reviewThumbZoomBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  reviewThumbZoomText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  reviewThumbLabelBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  reviewThumbLabelText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
  },
  reviewThumbEmpty: {
    height: 104,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(150, 150, 150, 0.05)",
  },
  reviewThumbEmptyText: {
    fontSize: 11,
    fontWeight: "500",
  },
  phoneInputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
  countryCodeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRightWidth: 1,
    borderColor: "rgba(150, 150, 150, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  countryCodeText: {
    fontSize: 13,
    fontWeight: "600",
  },
  phoneInputField: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: "500",
  },
});
