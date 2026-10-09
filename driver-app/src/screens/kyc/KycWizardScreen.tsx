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
  StatusBar as RNStatusBar,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTheme } from "../../hooks/useTheme";
import { useAuthStore } from "../../store/auth.store";
import {
  getKycState,
  saveKycPersonal,
  saveKycDocument,
  saveKycNominee,
  submitKyc,
} from "../../services/kyc.service";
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
  const [dob, setDob] = useState<string>("");
  const [gender, setGender] = useState<"male" | "female" | "other">("male");
  const [address, setAddress] = useState<string>("");
  const [isSavingPersonal, setIsSavingPersonal] = useState<boolean>(false);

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

  // Step 4 State: Nominee
  const [nomineeName, setNomineeName] = useState<string>("");
  const [nomineeRelationship, setNomineeRelationship] = useState<string>("Spouse");
  const [nomineeDob, setNomineeDob] = useState<string>("");
  const [nomineeIdUrl, setNomineeIdUrl] = useState<string | null>(null);

  // Step 5 State
  const [declarationAgreed, setDeclarationAgreed] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Helper to find existing document in kycData
  const getDoc = (type: string): KycDocumentItem | undefined => {
    return kycData?.documents?.find((d) => d.document_type === type);
  };

  const loadKyc = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getKycState();
      if (res && res.data) {
        const d = res.data;
        setKycData(d);

        // Populate fields
        setName(d.name || authUser?.name || "");
        setEmail(d.email || authUser?.email || "");
        setPhone(d.phone || authUser?.phone || "");
        setDob(d.date_of_birth ? d.date_of_birth.substring(0, 10) : "");
        setGender((d.gender as any) || "male");
        setAddress(d.address || "");

        // Selfie
        setSelfieUrl(d.selfie_url || null);

        // Documents
        const dl = d.documents?.find((doc) => doc.document_type === "driving_licence");
        if (dl) {
          setDlFrontUrl(dl.document_url || null);
          setDlBackUrl(dl.back_document_url || null);
          setDlNumber(dl.document_number || "");
          setDlExpiry(dl.expiry_date ? dl.expiry_date.substring(0, 10) : "");
        }

        const idDoc = d.documents?.find((doc) => doc.document_type === "identity_card");
        if (idDoc) {
          setIdFrontUrl(idDoc.document_url || null);
          setIdBackUrl(idDoc.back_document_url || null);
          setIdNumber(idDoc.document_number || "");
        }

        const pan = d.documents?.find((doc) => doc.document_type === "pan_card");
        if (pan) {
          setPanFrontUrl(pan.document_url || null);
          setPanNumber(pan.document_number || "");
        }

        const pcc = d.documents?.find((doc) => doc.document_type === "police_clearance");
        if (pcc) {
          setPccFrontUrl(pcc.document_url || null);
          setPccNumber(pcc.document_number || "");
          setPccIssueDate(pcc.issue_date ? pcc.issue_date.substring(0, 10) : "");
        }

        // Nominee
        setNomineeName(d.nominee_name || "");
        setNomineeRelationship(d.nominee_relationship || "Spouse");
        setNomineeDob(d.nominee_dob ? d.nominee_dob.substring(0, 10) : "");
        setNomineeIdUrl(d.nominee_id_url || null);
      }
    } catch (err: any) {
      console.error("Failed to load KYC state:", err);
      Alert.alert("Network Error", "Unable to fetch KYC data. Please check your connection.");
    } finally {
      setIsLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    loadKyc();
  }, [loadKyc]);

  // Handle Save Step 1: Personal (All fields required)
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
    if (!dob.trim()) {
      Alert.alert("Date of Birth Required", "Please enter your date of birth in YYYY-MM-DD format.");
      return;
    }
    // Age check
    const birthDate = new Date(dob.trim());
    if (isNaN(birthDate.getTime())) {
      Alert.alert("Invalid Date", "Please enter a valid date in YYYY-MM-DD format (e.g. 1998-05-15).");
      return;
    }
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    if (age < 18) {
      Alert.alert("Age Restriction", "You must be at least 18 years old to register as a fleet driver.");
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      Alert.alert("Residential Address Required", "Please enter your complete residential address (House/Flat No, Street, City, State, PIN).");
      return;
    }

    setIsSavingPersonal(true);
    try {
      await saveKycPersonal({
        name: name.trim(),
        email: email.trim(),
        date_of_birth: dob.trim(),
        gender,
        address: address.trim(),
      });
      setCurrentMode("step2");
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error?.message ||
        err?.message ||
        "Failed to save personal details.";
      Alert.alert("Save Error", typeof msg === "string" ? msg : JSON.stringify(msg));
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
        expiry_date: dlExpiry || undefined,
        license_types: dlCategories,
      });
      setStep3Sub(2);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to save Driving Licence.";
      Alert.alert("Save Error", typeof msg === "string" ? msg : JSON.stringify(msg));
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
      const msg = err?.response?.data?.message || err?.message || "Failed to save Identity Card.";
      Alert.alert("Save Error", typeof msg === "string" ? msg : JSON.stringify(msg));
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
      const msg = err?.response?.data?.message || err?.message || "Failed to save PAN Card.";
      Alert.alert("Save Error", typeof msg === "string" ? msg : JSON.stringify(msg));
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
        issue_date: pccIssueDate || undefined,
      });
      setCurrentMode("step4");
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to save Police Clearance Certificate.";
      Alert.alert("Save Error", typeof msg === "string" ? msg : JSON.stringify(msg));
    }
  };

  // Handle Save Step 4: Nominee
  const handleSaveNominee = async () => {
    if (!nomineeName.trim()) {
      Alert.alert("Nominee Name Required", "Please enter the full legal name of your nominee.");
      return;
    }
    try {
      await saveKycNominee({
        nominee_name: nomineeName.trim(),
        nominee_relationship: nomineeRelationship,
        nominee_relation: nomineeRelationship,
        nominee_dob: nomineeDob || undefined,
        nominee_id_url: nomineeIdUrl || undefined,
      });
      setCurrentMode("step5");
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Failed to save nominee details.";
      Alert.alert("Save Error", typeof msg === "string" ? msg : JSON.stringify(msg));
    }
  };

  // Handle Final Submit
  const handleFinalSubmit = async () => {
    if (!declarationAgreed) {
      Alert.alert("Declaration Required", "Please agree to the truthfulness declaration before submitting.");
      return;
    }
    setIsSubmitting(true);
    try {
      await submitKyc();
      setCurrentMode("success");
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Could not submit KYC dossier. Please ensure all mandatory documents are uploaded.";
      Alert.alert("Submission Failed", typeof msg === "string" ? msg : JSON.stringify(msg));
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

    return (
      <View style={[styles.safeArea, { backgroundColor: theme.surface, paddingTop: topInset }]}>
        <RNStatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.surface} />
        <View style={styles.topHeader}>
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
          {/* Rejection Alert Banner */}
          {isRejected && (
            <View
              style={[
                styles.rejectionBanner,
                { backgroundColor: isDark ? "rgba(239, 68, 68, 0.2)" : "#FEE2E2" },
              ]}
            >
              <View style={styles.bannerRow}>
                <AlertTriangleIcon color={theme.danger} size={22} />
                <Text style={[styles.bannerTitle, { color: theme.danger }]}>
                  Action Required: Dossier Rejected
                </Text>
              </View>
              <Text style={[styles.bannerMessage, { color: theme.textPrimary }]}>
                {kycData?.rejection_reason ||
                  "Some details or documents did not pass verification. Please inspect the steps below, update the required items, and resubmit."}
              </Text>
            </View>
          )}

          {/* Under Review Banner */}
          {isUnderReview && (
            <View
              style={[
                styles.rejectionBanner,
                { backgroundColor: isDark ? "rgba(245, 158, 11, 0.2)" : "#FEF3C7" },
              ]}
            >
              <View style={styles.bannerRow}>
                <InfoCircleIcon color="#D97706" size={22} />
                <Text style={[styles.bannerTitle, { color: "#D97706" }]}>
                  Dossier Under Review
                </Text>
              </View>
              <Text style={[styles.bannerMessage, { color: theme.textPrimary }]}>
                Your verification documents are currently being reviewed by admin dispatch.
              </Text>
            </View>
          )}

          {/* Hero Explainer */}
          <View style={styles.introCard}>
            <Text style={[styles.introTitle, { color: theme.textPrimary }]}>
              5-Step Fleet Onboarding
            </Text>
            <Text style={[styles.introDesc, { color: theme.textSecondary }]}>
              To ensure compliance and passenger safety, complete all 5 steps to verify your identity and unlock active trip assignments.
            </Text>
          </View>

          {/* 5 Steps List */}
          <View style={styles.stepsList}>
            {/* Step 1 */}
            <Pressable
              onPress={() => setCurrentMode("step1")}
              style={[styles.stepCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <View style={[styles.stepNumCircle, { backgroundColor: s1Complete ? theme.success : theme.primary }]}>
                {s1Complete ? <CheckCircleIcon color="#FFFFFF" size={16} /> : <Text style={styles.stepNumText}>1</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.stepTitle, { color: theme.textPrimary }]}>
                  Personal Information
                </Text>
                <Text style={[styles.stepMeta, { color: theme.textSecondary }]}>
                  Name, Locked Phone, Email, DOB & Address
                </Text>
              </View>
              <ChevronRightIcon color={theme.textMuted} size={18} />
            </Pressable>

            {/* Step 2 */}
            <Pressable
              onPress={() => setCurrentMode("step2")}
              style={[styles.stepCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <View style={[styles.stepNumCircle, { backgroundColor: s2Complete ? theme.success : theme.primary }]}>
                {s2Complete ? <CheckCircleIcon color="#FFFFFF" size={16} /> : <Text style={styles.stepNumText}>2</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.stepTitle, { color: theme.textPrimary }]}>
                  Profile Live Selfie
                </Text>
                <Text style={[styles.stepMeta, { color: theme.textSecondary }]}>
                  Clear frontal photo with lighting guidelines
                </Text>
              </View>
              <ChevronRightIcon color={theme.textMuted} size={18} />
            </Pressable>

            {/* Step 3 */}
            <Pressable
              onPress={() => { setCurrentMode("step3"); setStep3Sub(1); }}
              style={[styles.stepCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <View style={[styles.stepNumCircle, { backgroundColor: s3Complete ? theme.success : theme.primary }]}>
                {s3Complete ? <CheckCircleIcon color="#FFFFFF" size={16} /> : <Text style={styles.stepNumText}>3</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.stepTitle, { color: theme.textPrimary }]}>
                  Core Documents (4 Steps)
                </Text>
                <Text style={[styles.stepMeta, { color: theme.textSecondary }]}>
                  Driving Licence, Aadhaar/Voter, PAN & PCC (Mandatory)
                </Text>
              </View>
              <ChevronRightIcon color={theme.textMuted} size={18} />
            </Pressable>

            {/* Step 4 */}
            <Pressable
              onPress={() => setCurrentMode("step4")}
              style={[styles.stepCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <View style={[styles.stepNumCircle, { backgroundColor: s4Complete ? theme.success : theme.primary }]}>
                {s4Complete ? <CheckCircleIcon color="#FFFFFF" size={16} /> : <Text style={styles.stepNumText}>4</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.stepTitle, { color: theme.textPrimary }]}>
                  Nominee Details
                </Text>
                <Text style={[styles.stepMeta, { color: theme.textSecondary }]}>
                  Emergency contact, relationship & ID proof
                </Text>
              </View>
              <ChevronRightIcon color={theme.textMuted} size={18} />
            </Pressable>

            {/* Step 5 */}
            <Pressable
              onPress={() => setCurrentMode("step5")}
              style={[styles.stepCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <View style={[styles.stepNumCircle, { backgroundColor: theme.primary }]}>
                <Text style={styles.stepNumText}>5</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.stepTitle, { color: theme.textPrimary }]}>
                  Review & Final Submission
                </Text>
                <Text style={[styles.stepMeta, { color: theme.textSecondary }]}>
                  Verify all entered details and transmit dossier
                </Text>
              </View>
              <ChevronRightIcon color={theme.textMuted} size={18} />
            </Pressable>
          </View>

          {/* Action CTAs: Start KYC vs Do Later */}
          <View style={styles.gatewayActions}>
            <Pressable
              onPress={() => {
                if (!s1Complete) setCurrentMode("step1");
                else if (!s2Complete) setCurrentMode("step2");
                else if (!s3Complete) { setCurrentMode("step3"); setStep3Sub(1); }
                else if (!s4Complete) setCurrentMode("step4");
                else setCurrentMode("step5");
              }}
              style={[styles.primaryCtaBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.primaryCtaText}>
                {isRejected ? "Fix & Resubmit Dossier →" : s1Complete ? "Continue Verification →" : "Start KYC Process →"}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleDoLater}
              style={[styles.secondaryCtaBtn, { borderColor: theme.border }]}
            >
              <Text style={[styles.secondaryCtaText, { color: theme.textSecondary }]}>
                Do Later (Save Draft & Exit)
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

            {/* DOB */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>
                Date of Birth (YYYY-MM-DD) <Text style={{ color: theme.danger }}>*</Text>
              </Text>
              <TextInput
                value={dob}
                onChangeText={setDob}
                placeholder="YYYY-MM-DD (e.g. 1998-05-15)"
                placeholderTextColor={theme.textMuted}
                style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
              />
              <Text style={[styles.fieldHelper, { color: theme.textMuted }]}>
                Driver must be at least 18 years old to drive.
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

            {/* Address */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>
                Residential Address <Text style={{ color: theme.danger }}>*</Text>
              </Text>
              <TextInput
                value={address}
                onChangeText={setAddress}
                placeholder="House/Flat No, Street Name, City, State, PIN"
                placeholderTextColor={theme.textMuted}
                multiline
                numberOfLines={3}
                style={[
                  styles.inputBoxMultiline,
                  { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary },
                ]}
              />
              <Text style={[styles.fieldHelper, { color: theme.textMuted }]}>
                Must match the address on your uploaded Identity Card.
              </Text>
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
            onSaved={(savedKey) => {
              setSelfieUrl(savedKey);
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
                <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>Expiry Date (YYYY-MM-DD)</Text>
                <TextInput
                  value={dlExpiry}
                  onChangeText={setDlExpiry}
                  placeholder="2030-12-31"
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
                onUploaded={(key) => setDlFrontUrl(key)}
              />

              <DocumentUploadSlot
                label="Licence Back Photo"
                slotName="dl_back"
                existingUrl={dlBackUrl}
                previewUrl={getDoc("driving_licence")?.back_view_url}
                onUploaded={(key) => setDlBackUrl(key)}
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
                onUploaded={(key) => setIdFrontUrl(key)}
              />

              <DocumentUploadSlot
                label={`${idSubType === "aadhaar" ? "Aadhaar" : "Voter ID"} Back Photo`}
                slotName="id_back"
                existingUrl={idBackUrl}
                previewUrl={getDoc("identity_card")?.back_view_url}
                onUploaded={(key) => setIdBackUrl(key)}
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
                onUploaded={(key) => setPanFrontUrl(key)}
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
                <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>Issue Date (YYYY-MM-DD)</Text>
                <TextInput
                  value={pccIssueDate}
                  onChangeText={setPccIssueDate}
                  placeholder="2025-01-15"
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
                onUploaded={(key) => setPccFrontUrl(key)}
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
              Step 4: Nominee Details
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
                  Required for accidental driver insurance and fleet welfare coverage.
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
              <Text style={[styles.fieldLabel, { color: theme.textPrimary }]}>Nominee DOB (YYYY-MM-DD)</Text>
              <TextInput
                value={nomineeDob}
                onChangeText={setNomineeDob}
                placeholder="1998-04-12"
                placeholderTextColor={theme.textMuted}
                style={[styles.inputBox, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.textPrimary }]}
              />
            </View>

            <DocumentUploadSlot
              label="Nominee Government ID Proof (Aadhaar / Voter ID)"
              slotName="nominee_id"
              existingUrl={nomineeIdUrl}
              previewUrl={kycData?.nominee_id_view_url}
              onUploaded={(key) => setNomineeIdUrl(key)}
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
  return (
    <View style={[styles.safeArea, { backgroundColor: theme.surface, paddingTop: topInset }]}>
      <RNStatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={theme.surface} />
      <View style={styles.topHeader}>
        <Pressable onPress={() => setCurrentMode("overview")} style={styles.backIconButton} hitSlop={12}>
          <ArrowLeftIcon color={theme.textPrimary} size={22} />
        </Pressable>
        <View style={styles.headerCenterCol}>
          <Text style={[styles.topHeaderTitle, { color: theme.textPrimary }]}>
            Step 5: Review & Submit
          </Text>
          <Text style={[styles.headerStepCounter, { color: theme.textMuted }]}>
            Step 5 of 5 • 100% Completed
          </Text>
        </View>
        <Pressable onPress={handleDoLater} style={styles.doLaterBtn}>
          <Text style={[styles.headerLaterText, { color: theme.primary }]}>Do Later</Text>
        </Pressable>
      </View>

      {/* Progress Bar Track */}
      <View style={[styles.stepProgressBarTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#E2E8F0" }]}>
        <View style={[styles.stepProgressBarFill, { width: "100%", backgroundColor: theme.primary }]} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { backgroundColor: theme.background }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.reviewBanner}>
          <Text style={[styles.reviewBannerTitle, { color: theme.textPrimary }]}>
            Verify Entered Information
          </Text>
          <Text style={[styles.reviewBannerSub, { color: theme.textSecondary }]}>
            Please verify all details before submitting for manual admin compliance approval. You can tap "Edit" on any section if corrections are needed.
          </Text>
        </View>

        {/* Section 1 Review */}
        <View style={[styles.reviewCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.reviewCardHeader}>
            <Text style={[styles.reviewSectionTitle, { color: theme.textPrimary }]}>
              1. Personal Details
            </Text>
            <Pressable onPress={() => setCurrentMode("step1")} style={styles.editBtn}>
              <Text style={[styles.editBtnText, { color: theme.primary }]}>Edit</Text>
            </Pressable>
          </View>
          <View style={styles.reviewGrid}>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Name:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{name || "—"}</Text>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Phone:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{phone || "—"}</Text>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Email:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{email || "—"}</Text>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>DOB:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{dob || "—"}</Text>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Gender:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{gender || "—"}</Text>
          </View>
        </View>

        {/* Section 2 Review: Selfie */}
        <View style={[styles.reviewCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.reviewCardHeader}>
            <Text style={[styles.reviewSectionTitle, { color: theme.textPrimary }]}>
              2. Profile Selfie
            </Text>
            <Pressable onPress={() => setCurrentMode("step2")} style={styles.editBtn}>
              <Text style={[styles.editBtnText, { color: theme.primary }]}>Edit</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={[styles.miniSelfieCircle, { borderColor: theme.primary }]}>
              <CameraIcon color={theme.primary} size={20} />
            </View>
            <Text style={[styles.reviewVal, { color: theme.success, fontWeight: "600" }]}>
              ✓ Live Selfie Uploaded
            </Text>
          </View>
        </View>

        {/* Section 3 Review: 4 Documents */}
        <View style={[styles.reviewCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.reviewCardHeader}>
            <Text style={[styles.reviewSectionTitle, { color: theme.textPrimary }]}>
              3. Verification Documents
            </Text>
            <Pressable onPress={() => { setCurrentMode("step3"); setStep3Sub(1); }} style={styles.editBtn}>
              <Text style={[styles.editBtnText, { color: theme.primary }]}>Edit</Text>
            </Pressable>
          </View>
          <View style={styles.docReviewList}>
            <View style={styles.docReviewItem}>
              <Text style={[styles.docItemTitle, { color: theme.textPrimary }]}>• Driving Licence</Text>
              <Text style={[styles.docItemNum, { color: theme.textSecondary }]}>
                {dlNumber ? `No: ${dlNumber}` : "Not uploaded"}
              </Text>
            </View>
            <View style={styles.docReviewItem}>
              <Text style={[styles.docItemTitle, { color: theme.textPrimary }]}>
                • {idSubType === "aadhaar" ? "Aadhaar Card" : "Voter ID"}
              </Text>
              <Text style={[styles.docItemNum, { color: theme.textSecondary }]}>
                {idNumber ? `No: ${idNumber}` : "Not uploaded"}
              </Text>
            </View>
            <View style={styles.docReviewItem}>
              <Text style={[styles.docItemTitle, { color: theme.textPrimary }]}>• PAN Card</Text>
              <Text style={[styles.docItemNum, { color: theme.textSecondary }]}>
                {panNumber ? `No: ${panNumber}` : "Not uploaded"}
              </Text>
            </View>
            <View style={styles.docReviewItem}>
              <Text style={[styles.docItemTitle, { color: theme.textPrimary }]}>
                • Police Clearance Certificate (PCC) *
              </Text>
              <Text style={[styles.docItemNum, { color: pccFrontUrl ? theme.success : theme.danger, fontWeight: "600" }]}>
                {pccFrontUrl ? "✓ Verified Upload" : "⚠️ MISSING (Required)"}
              </Text>
            </View>
          </View>
        </View>

        {/* Section 4 Review: Nominee */}
        <View style={[styles.reviewCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.reviewCardHeader}>
            <Text style={[styles.reviewSectionTitle, { color: theme.textPrimary }]}>
              4. Nominee Details
            </Text>
            <Pressable onPress={() => setCurrentMode("step4")} style={styles.editBtn}>
              <Text style={[styles.editBtnText, { color: theme.primary }]}>Edit</Text>
            </Pressable>
          </View>
          <View style={styles.reviewGrid}>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Name:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{nomineeName || "—"}</Text>
            <Text style={[styles.reviewKey, { color: theme.textMuted }]}>Relationship:</Text>
            <Text style={[styles.reviewVal, { color: theme.textPrimary }]}>{nomineeRelationship || "—"}</Text>
          </View>
        </View>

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
            <Text style={styles.primaryCtaText}>Submit KYC Dossier for Verification</Text>
          )}
        </Pressable>
      </ScrollView>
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
  introCard: {
    gap: 4,
  },
  introTitle: {
    fontSize: 20,
    fontWeight: "800",
  },
  introDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  stepsList: {
    gap: 10,
  },
  stepCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  stepNumCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 13,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  stepMeta: {
    fontSize: 11,
    marginTop: 2,
  },
  gatewayActions: {
    marginTop: 10,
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
    gap: 4,
  },
  reviewBannerTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  reviewBannerSub: {
    fontSize: 12,
    lineHeight: 16,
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
});
