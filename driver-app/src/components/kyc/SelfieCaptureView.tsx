import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Image,
  ActivityIndicator,
  Alert,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useTheme } from "../../hooks/useTheme";
import { CameraIcon, CheckCircleIcon, AlertTriangleIcon, EyeIcon } from "./KycIcons";
import { FullScreenImageModal } from "./FullScreenImageModal";
import { getKycUploadUrl, uploadFileToR2, saveKycSelfie } from "../../services/kyc.service";

interface SelfieCaptureViewProps {
  existingUrl?: string | null;
  previewUrl?: string | null;
  onSaved: (selfieUrl: string, localUri?: string) => void;
  isRejected?: boolean;
  rejectionNote?: string;
  disabled?: boolean;
}

export const SelfieCaptureView: React.FC<SelfieCaptureViewProps> = ({
  existingUrl,
  previewUrl,
  onSaved,
  isRejected = false,
  rejectionNote,
  disabled = false,
}) => {
  const { theme, isDark } = useTheme();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isPreviewModalVisible, setIsPreviewModalVisible] = useState<boolean>(false);
  const [showInstructions, setShowInstructions] = useState<boolean>(
    !existingUrl && !previewUrl
  );

  const displayUri = photoUri || previewUrl || existingUrl;

  const handleLaunchCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Camera Permission Required",
          "Please grant camera access to take your verification selfie."
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        cameraType: ImagePicker.CameraType.front,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setPhotoUri(asset.uri);
        setShowInstructions(false);
      }
    } catch (err: any) {
      console.error("Camera error:", err);
      Alert.alert("Camera Error", err.message || "Failed to open camera.");
    }
  };

  const handleConfirmAndUpload = async () => {
    if (!photoUri) return;

    setIsUploading(true);
    try {
      // 1. Get presigned R2 upload URL
      const presigned = await getKycUploadUrl("selfie", "image/jpeg");
      const uploadUrl = presigned.data?.uploadUrl;
      const key = presigned.data?.key || presigned.data?.fileKey;

      if (!uploadUrl || !key) {
        throw new Error("Invalid presigned upload response from server");
      }

      // 2. Upload to Cloudflare R2
      await uploadFileToR2(uploadUrl, photoUri, "image/jpeg");

      // 3. Save to backend
      await saveKycSelfie({ selfie_url: key, selfieUrl: key });

      onSaved(key, photoUri);
      Alert.alert("Success", "Live selfie uploaded and saved successfully!");
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to upload selfie. Please try again.";
      Alert.alert(
        "Upload Error",
        typeof msg === "string" ? msg : JSON.stringify(msg)
      );
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <View style={styles.container}>
      {isRejected && rejectionNote && (
        <View
          style={[
            styles.rejectedBox,
            { backgroundColor: isDark ? "rgba(239, 68, 68, 0.15)" : "#FEF2F2" },
          ]}
        >
          <Text style={[styles.rejectedText, { color: theme.danger }]}>
            ⚠️ {rejectionNote}
          </Text>
        </View>
      )}

      {/* 1. Instruction Card Before Opening Camera */}
      {showInstructions ? (
        <View
          style={[
            styles.instructionsCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.instructionsHeader}>
            <View
              style={[
                styles.iconRound,
                {
                  backgroundColor: isDark
                    ? "rgba(79, 70, 229, 0.2)"
                    : "rgba(79, 70, 229, 0.1)",
                },
              ]}
            >
              <CameraIcon color={theme.primary} size={26} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.instructionTitle, { color: theme.textPrimary }]}
              >
                Live Profile Selfie Instructions
              </Text>
              <Text
                style={[styles.instructionSub, { color: theme.textSecondary }]}
              >
                Used for your official Driver ID and Passenger safety verification.
              </Text>
            </View>
          </View>

          <View style={styles.rulesList}>
            <View style={styles.ruleItem}>
              <Text style={styles.ruleEmoji}>💡</Text>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.ruleLabel, { color: theme.textPrimary }]}
                >
                  Good & Clear Lighting
                </Text>
                <Text
                  style={[styles.ruleDesc, { color: theme.textMuted }]}
                >
                  Ensure your face is well-lit from the front. Avoid shadows or bright backlights.
                </Text>
              </View>
            </View>

            <View style={styles.ruleItem}>
              <Text style={styles.ruleEmoji}>👓</Text>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.ruleLabel, { color: theme.textPrimary }]}
                >
                  No Face Coverings or Sunglasses
                </Text>
                <Text
                  style={[styles.ruleDesc, { color: theme.textMuted }]}
                >
                  Remove sunglasses, dark spectacles, caps, hats, and face masks.
                </Text>
              </View>
            </View>

            <View style={styles.ruleItem}>
              <Text style={styles.ruleEmoji}>🎯</Text>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.ruleLabel, { color: theme.textPrimary }]}
                >
                  Direct Frontal View
                </Text>
                <Text
                  style={[styles.ruleDesc, { color: theme.textMuted }]}
                >
                  Look directly into the camera lens with your full face centered and upright.
                </Text>
              </View>
            </View>
          </View>

          {!disabled && (
            <Pressable
              onPress={handleLaunchCamera}
              style={[
                styles.openCameraBtn,
                { backgroundColor: theme.primary },
              ]}
            >
              <CameraIcon color="#FFFFFF" size={18} />
              <Text style={styles.openCameraBtnText}>
                Open Camera & Take Selfie
              </Text>
            </Pressable>
          )}
        </View>
      ) : (
        /* 2. Captured Photo Preview & Oval Alignment */
        <View
          style={[
            styles.previewContainer,
            {
              backgroundColor: theme.surface,
              borderColor: isRejected ? theme.danger : theme.border,
            },
          ]}
        >
          {/* Circular/Oval Frame Guide */}
          <View
            style={[
              styles.ovalGuideFrame,
              {
                borderColor: theme.primary,
                backgroundColor: isDark ? "#0F172A" : "#F8FAFC",
              },
            ]}
          >
            {displayUri ? (
              <Pressable
                onPress={() => setIsPreviewModalVisible(true)}
                style={styles.ovalImagePressable}
                accessibilityLabel="View selfie full screen"
              >
                <Image source={{ uri: displayUri }} style={styles.ovalImage} />
                <View style={styles.selfieZoomBadge}>
                  <EyeIcon color="#FFFFFF" size={12} />
                  <Text style={styles.selfieZoomText}>Tap to Enlarge</Text>
                </View>
              </Pressable>
            ) : (
              <View style={styles.emptyOval}>
                <CameraIcon color={theme.textMuted} size={40} />
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                  No photo captured
                </Text>
              </View>
            )}

            {isUploading && (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator size="large" color="#FFFFFF" />
                <Text style={styles.loadingText}>Uploading to Cloud...</Text>
              </View>
            )}
          </View>

          <Text
            style={[styles.previewInstruction, { color: theme.textSecondary }]}
          >
            Ensure your full face is visible, eyes open, and well-lit. Tap photo to view full screen.
          </Text>

          {!disabled && !isUploading && (
            <View style={styles.actionRow}>
              {displayUri && (
                <Pressable
                  onPress={() => setIsPreviewModalVisible(true)}
                  style={[
                    styles.instructionsLinkBtn,
                    { borderColor: theme.border },
                  ]}
                >
                  <EyeIcon color={theme.textPrimary} size={14} />
                  <Text style={[styles.linkBtnText, { color: theme.textPrimary }]}>
                    Full Screen
                  </Text>
                </Pressable>
              )}

              <Pressable
                onPress={handleLaunchCamera}
                style={[
                  styles.retakeBtn,
                  { borderColor: theme.primary },
                ]}
              >
                <CameraIcon color={theme.primary} size={16} />
                <Text style={[styles.retakeBtnText, { color: theme.primary }]}>
                  Retake Photo
                </Text>
              </Pressable>

              {photoUri && (
                <Pressable
                  onPress={handleConfirmAndUpload}
                  style={[
                    styles.confirmBtn,
                    { backgroundColor: theme.primary },
                  ]}
                >
                  <CheckCircleIcon color="#FFFFFF" size={16} />
                  <Text style={styles.confirmBtnText}>Save Selfie</Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Full Screen High-Res Modal */}
          <FullScreenImageModal
            visible={isPreviewModalVisible}
            imageUrl={displayUri}
            title="Profile Live Selfie Photo"
            onClose={() => setIsPreviewModalVisible(false)}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  rejectedBox: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  rejectedText: {
    fontSize: 13,
    fontWeight: "600",
  },
  instructionsCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
  },
  instructionsHeader: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    marginBottom: 16,
  },
  iconRound: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  instructionTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  instructionSub: {
    fontSize: 12,
    marginTop: 2,
  },
  rulesList: {
    gap: 14,
    marginBottom: 20,
  },
  ruleItem: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  ruleEmoji: {
    fontSize: 20,
    marginTop: 2,
  },
  ruleLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  ruleDesc: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  openCameraBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  openCameraBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  previewContainer: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
  },
  ovalGuideFrame: {
    width: 220,
    height: 260,
    borderRadius: 110,
    borderWidth: 3,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  ovalImagePressable: {
    width: "100%",
    height: "100%",
    position: "relative",
  },
  ovalImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  selfieZoomBadge: {
    position: "absolute",
    bottom: 8,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  selfieZoomText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "600",
  },
  emptyOval: {
    alignItems: "center",
    gap: 8,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  loadingText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  previewInstruction: {
    fontSize: 12,
    textAlign: "center",
    marginBottom: 16,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  instructionsLinkBtn: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  linkBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  retakeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retakeBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
  confirmBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  confirmBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
});
