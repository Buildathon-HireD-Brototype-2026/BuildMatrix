import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import * as Updates from "expo-updates";

import { useTheme } from "../src/context/ThemeContext";
import { useAuthStore } from "../src/store/auth.store";

export default function LoadingScreen() {
  const { theme, isDark } = useTheme();
  const hydrate = useAuthStore((state) => state.hydrate);

  const [statusMessage, setStatusMessage] = useState<string>("Driver Portal");
  const [isUpdating, setIsUpdating] = useState<boolean>(false);

  // Animation drivers
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 1. Initial screen fade in
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 450,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();

    // 2. Continuous smooth breathing/pulsing effect for bordered logo
    const breathingLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    // 3. Smooth gliding indicator bar
    const progressLoop = Animated.loop(
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 1300,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    );

    breathingLoop.start();
    progressLoop.start();

    // 4. OTA Update Check & Hydration
    let isMounted = true;

    const checkAndApplyOtaUpdate = async (): Promise<boolean> => {
      // In dev mode (Expo Go / local metro), Updates API is disabled
      if (__DEV__ || !Updates.isEnabled) {
        return false;
      }

      try {
        // Enforce a 3.5-second safety timeout so poor signal / offline devices never hang
        const timeoutPromise = new Promise<{ isAvailable: boolean }>((resolve) =>
          setTimeout(() => resolve({ isAvailable: false }), 3500)
        );

        const checkPromise = Updates.checkForUpdateAsync();
        const result = await Promise.race([checkPromise, timeoutPromise]);

        if (result && result.isAvailable) {
          if (!isMounted) return true;
          setStatusMessage("Updating to latest version...");
          setIsUpdating(true);

          const fetchResult = await Updates.fetchUpdateAsync();
          if (fetchResult && fetchResult.isNew) {
            // Immediately restart the JS runtime into the new bundle!
            await Updates.reloadAsync();
            return true;
          }
        }
      } catch (err) {
        // Network timeout or offline - gracefully skip and continue
        console.log("OTA update check skipped or timed out:", err);
      }
      return false;
    };

    const initApp = async () => {
      const minDuration = new Promise((resolve) => setTimeout(resolve, 1400));
      try {
        // Check and apply any pending OTA update
        const updateApplied = await checkAndApplyOtaUpdate();
        if (updateApplied) {
          // App will reload via Updates.reloadAsync()
          return;
        }

        await Promise.all([hydrate(), minDuration]);
      } catch {
        await minDuration;
      }

      if (!isMounted) return;

      const isAuthenticated = useAuthStore.getState().isAuthenticated;
      if (isAuthenticated) {
        router.replace("/(main)/home");
      } else {
        router.replace("/login");
      }
    };

    initApp();

    return () => {
      isMounted = false;
      breathingLoop.stop();
      progressLoop.stop();
    };
  }, [fadeAnim, pulseAnim, progressAnim, hydrate]);

  // Interpolated animation values
  const logoScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.04],
  });

  const outerHaloScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.99, 1.07],
  });

  const outerHaloOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.4, 0.85, 0.4],
  });

  const progressTranslate = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 140],
  });

  const textOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.65, 0.95],
  });

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Animated.View style={[styles.contentWrapper, { opacity: fadeAnim }]}>
        {/* Central Logo */}
        <Animated.View
          style={[
            styles.logoContainer,
            {
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <Image
            source={require("../assets/images/hired-logo.png")}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </Animated.View>

        {/* Smooth Loading Indicator Section */}
        <View style={styles.loadingSection}>
          {/* Subtle gliding loading bar */}
          <View
            style={[
              styles.progressTrack,
              {
                backgroundColor: isDark
                  ? "rgba(255, 255, 255, 0.1)"
                  : "rgba(15, 23, 42, 0.08)",
              },
            ]}
          >
            <Animated.View
              style={[
                styles.progressBar,
                {
                  backgroundColor: theme.primary,
                  transform: [{ translateX: progressTranslate }],
                },
              ]}
            />
          </View>

          {/* Smooth breathing status text */}
          <Animated.Text
            style={[
              styles.loadingText,
              {
                color: isUpdating ? theme.primary : theme.textSecondary,
                opacity: textOpacity,
              },
            ]}
          >
            {statusMessage}
          </Animated.Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  contentWrapper: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },

  logoContainer: {
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },

  logoImage: {
    width: 170,
    height: 58,
  },

  loadingSection: {
    alignItems: "center",
    marginTop: 36,
    gap: 12,
  },

  progressTrack: {
    width: 140,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },

  progressBar: {
    width: 56,
    height: "100%",
    borderRadius: 2,
  },

  loadingText: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
});