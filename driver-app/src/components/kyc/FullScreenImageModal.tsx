import React, { useState } from "react";
import {
  Modal,
  StyleSheet,
  View,
  Text,
  Image,
  Pressable,
  ActivityIndicator,
  StatusBar,
  Dimensions,
} from "react-native";
import { XCloseIcon } from "./KycIcons";

interface FullScreenImageModalProps {
  visible: boolean;
  imageUrl?: string | null;
  title?: string;
  onClose: () => void;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

export const FullScreenImageModal: React.FC<FullScreenImageModalProps> = ({
  visible,
  imageUrl,
  title = "Document Preview",
  onClose,
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />

        {/* Top Floating Header Bar */}
        <View style={styles.headerBar}>
          <View style={styles.titleCol}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.headerSubtitle}>Full Screen Inspection</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={14}>
            <XCloseIcon color="#FFFFFF" size={22} />
          </Pressable>
        </View>

        {/* Main Image View Area */}
        <Pressable style={styles.imageArea} onPress={onClose}>
          {imageUrl ? (
            <View style={styles.imageWrapper}>
              <Image
                source={{ uri: imageUrl }}
                style={styles.fullImage}
                resizeMode="contain"
                onLoadStart={() => {
                  setIsLoading(true);
                  setHasError(false);
                }}
                onLoadEnd={() => setIsLoading(false)}
                onError={() => {
                  setIsLoading(false);
                  setHasError(true);
                }}
              />
              {isLoading && (
                <View style={styles.loaderCenter}>
                  <ActivityIndicator size="large" color="#FFFFFF" />
                  <Text style={styles.loadingText}>Loading original resolution...</Text>
                </View>
              )}
              {hasError && (
                <View style={styles.loaderCenter}>
                  <Text style={styles.errorText}>Unable to load image preview.</Text>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.loaderCenter}>
              <Text style={styles.errorText}>No image available to display.</Text>
            </View>
          )}
        </Pressable>

        {/* Bottom Hint Bar */}
        <View style={styles.bottomBar}>
          <Text style={styles.bottomHintText}>Tap anywhere outside or ✕ to close</Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.94)",
    justifyContent: "space-between",
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 54,
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.12)",
    backgroundColor: "rgba(15, 23, 42, 0.8)",
  },
  titleCol: {
    flex: 1,
    marginRight: 12,
  },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  headerSubtitle: {
    color: "#94A3B8",
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  imageArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },
  imageWrapper: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  fullImage: {
    width: SCREEN_WIDTH - 24,
    height: SCREEN_HEIGHT - 180,
  },
  loaderCenter: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    color: "#E2E8F0",
    fontSize: 13,
    fontWeight: "500",
  },
  errorText: {
    color: "#F87171",
    fontSize: 14,
    fontWeight: "600",
  },
  bottomBar: {
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15, 23, 42, 0.6)",
  },
  bottomHintText: {
    color: "#94A3B8",
    fontSize: 12,
  },
});
