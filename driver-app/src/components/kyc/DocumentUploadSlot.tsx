import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useTheme } from "../../hooks/useTheme";
import { CameraIcon, UploadCloudIcon, CheckCircleIcon, EyeIcon } from "./KycIcons";
import { FullScreenImageModal } from "./FullScreenImageModal";
import { getKycUploadUrl, uploadFileToR2 } from "../../services/kyc.service";

interface DocumentUploadSlotProps {
  label: string;
  slotName: string;
  existingUrl?: string | null;
  previewUrl?: string | null;
  onUploaded: (uploadedKey: string, localUri: string) => void;
  required?: boolean;
  isRejected?: boolean;
  rejectionNote?: string;
  disabled?: boolean;
}

export const DocumentUploadSlot: React.FC<DocumentUploadSlotProps> = ({
  label,
  slotName,
  existingUrl,
  previewUrl,
  onUploaded,
  required = false,
  isRejected = false,
  rejectionNote,
  disabled = false,
}) => {
  const { theme, isDark } = useTheme();
  const [isUploading, setIsUploading] = useState(false);
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [isPreviewModalVisible, setIsPreviewModalVisible] = useState(false);

  const displayUri = localUri || previewUrl || existingUrl;

  const handlePickImage = async (useCamera: boolean) => {
    if (disabled) return;

    try {
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== "granted") {
          Alert.alert(
            "Permission Required",
            "Camera permission is required to capture document photos."
          );
          return;
        }
      } else {
        const { status } =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
          Alert.alert(
            "Permission Required",
            "Gallery permission is required to upload document photos."
          );
          return;
        }
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.8,
            allowsEditing: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.8,
            allowsEditing: true,
          });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        await processUpload(asset.uri, asset.mimeType || "image/jpeg");
      }
    } catch (err: any) {
      console.error("Image pick error:", err);
      Alert.alert("Upload Error", err.message || "Failed to select image.");
    }
  };

  const processUpload = async (uri: string, mimeType: string) => {
    setIsUploading(true);
    try {
      // 1. Get presigned R2 upload URL
      const presignedRes = await getKycUploadUrl(slotName, mimeType);
      const uploadUrl = presignedRes.data?.uploadUrl;
      const key = presignedRes.data?.key || presignedRes.data?.fileKey;

      if (!uploadUrl || !key) {
        throw new Error("Invalid presigned upload response from server");
      }

      // 2. Direct upload to R2
      await uploadFileToR2(uploadUrl, uri, mimeType);

      // 3. Update local state and trigger callback with R2 key
      setLocalUri(uri);
      onUploaded(key, uri);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Could not upload document. Please try again.";
      Alert.alert(
        "Upload Failed",
        typeof msg === "string" ? msg : JSON.stringify(msg)
      );
    } finally {
      setIsUploading(false);
    }
  };

  const showChooser = () => {
    if (disabled) return;

    Alert.alert(
      `Upload ${label}`,
      "Choose a method to upload this document:",
      [
        {
          text: "Take Photo",
          onPress: () => handlePickImage(true),
        },
        {
          text: "Choose from Gallery",
          onPress: () => handlePickImage(false),
        },
        { text: "Cancel", style: "cancel" },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[styles.label, { color: theme.textPrimary }]}>
          {label} {required && <Text style={{ color: theme.danger }}>*</Text>}
        </Text>
        {displayUri && !isUploading && (
          <View style={styles.uploadedBadge}>
            <CheckCircleIcon color={theme.success} size={14} />
            <Text style={[styles.uploadedText, { color: theme.success }]}>
              Uploaded
            </Text>
          </View>
        )}
      </View>

      {isRejected && rejectionNote && (
        <View
          style={[
            styles.rejectedNoteBox,
            { backgroundColor: isDark ? "rgba(239, 68, 68, 0.15)" : "#FEF2F2" },
          ]}
        >
          <Text style={[styles.rejectedNoteText, { color: theme.danger }]}>
            ⚠️ {rejectionNote}
          </Text>
        </View>
      )}

      {displayUri ? (
        <View
          style={[
            styles.previewCard,
            {
              backgroundColor: theme.surface,
              borderColor: isRejected ? theme.danger : theme.border,
            },
          ]}
        >
          {/* Tap image to inspect in full screen */}
          <Pressable
            onPress={() => setIsPreviewModalVisible(true)}
            style={styles.imagePressable}
            accessibilityLabel={`View ${label} full screen`}
          >
            <Image source={{ uri: displayUri }} style={styles.previewImage} />
            <View style={styles.zoomBadge}>
              <EyeIcon color="#FFFFFF" size={14} />
              <Text style={styles.zoomBadgeText}>Tap to Enlarge Full Screen</Text>
            </View>
          </Pressable>

          {isUploading && (
            <View style={styles.uploadingOverlay}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.uploadingText}>Uploading to Cloud...</Text>
            </View>
          )}

          {!disabled && !isUploading && (
            <View style={styles.previewActions}>
              <Pressable
                onPress={() => setIsPreviewModalVisible(true)}
                style={[styles.inspectBtn, { borderColor: theme.border }]}
              >
                <EyeIcon color={theme.textPrimary} size={14} />
                <Text style={[styles.inspectBtnText, { color: theme.textPrimary }]}>
                  View Full Screen
                </Text>
              </Pressable>
              <Pressable
                onPress={showChooser}
                style={[
                  styles.changeBtn,
                  { backgroundColor: theme.primary },
                ]}
              >
                <CameraIcon color="#FFFFFF" size={14} />
                <Text style={styles.changeBtnText}>Change Photo</Text>
              </Pressable>
            </View>
          )}

          {/* Full Screen High-Res Modal */}
          <FullScreenImageModal
            visible={isPreviewModalVisible}
            imageUrl={displayUri}
            title={label}
            onClose={() => setIsPreviewModalVisible(false)}
          />
        </View>
      ) : (
        <Pressable
          onPress={showChooser}
          disabled={disabled || isUploading}
          style={[
            styles.uploadPlaceholder,
            {
              backgroundColor: isDark
                ? "rgba(255, 255, 255, 0.03)"
                : "rgba(15, 23, 42, 0.02)",
              borderColor: isRejected ? theme.danger : theme.border,
            },
          ]}
        >
          {isUploading ? (
            <View style={styles.centerCol}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text
                style={[styles.placeholderSub, { color: theme.textSecondary }]}
              >
                Uploading...
              </Text>
            </View>
          ) : (
            <View style={styles.centerCol}>
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: isDark
                      ? "rgba(79, 70, 229, 0.2)"
                      : "rgba(79, 70, 229, 0.08)",
                  },
                ]}
              >
                <UploadCloudIcon color={theme.primary} size={22} />
              </View>
              <Text style={[styles.placeholderTitle, { color: theme.primary }]}>
                Tap to Upload Photo
              </Text>
              <Text
                style={[styles.placeholderSub, { color: theme.textMuted }]}
              >
                Camera or Gallery (JPG, PNG up to 10MB)
              </Text>
            </View>
          )}
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  uploadedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  uploadedText: {
    fontSize: 11,
    fontWeight: "600",
  },
  rejectedNoteBox: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginBottom: 6,
  },
  rejectedNoteText: {
    fontSize: 12,
    fontWeight: "500",
  },
  uploadPlaceholder: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: 12,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  centerCol: {
    alignItems: "center",
    gap: 6,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  placeholderTitle: {
    fontSize: 13,
    fontWeight: "600",
  },
  placeholderSub: {
    fontSize: 11,
  },
  previewCard: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: "hidden",
    position: "relative",
  },
  previewImage: {
    width: "100%",
    height: 160,
    resizeMode: "cover",
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  uploadingText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  previewActions: {
    padding: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  imagePressable: {
    position: "relative",
    width: "100%",
  },
  zoomBadge: {
    position: "absolute",
    bottom: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  zoomBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "600",
  },
  inspectBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  inspectBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  changeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  changeBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
});
