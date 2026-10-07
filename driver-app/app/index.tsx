import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";

import { useTheme } from "../src/context/ThemeContext";
import { useAuthStore } from "../src/store/auth.store";

export default function LoadingScreen() {
  const { theme, isDark } = useTheme();
  const hydrate = useAuthStore((state) => state.hydrate);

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

    // 4. Hydration & intentional smooth entry
    let isMounted = true;
    const initApp = async () => {
      const minDuration = new Promise((resolve) => setTimeout(resolve, 1400));
      try {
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
        {/* Outer breathing halo ring around the bordered logo */}
        <Animated.View
          style={[
            styles.outerHaloRing,
            {
              borderColor: isDark
                ? "rgba(99, 102, 241, 0.35)"
                : "rgba(79, 70, 229, 0.22)",
              transform: [{ scale: outerHaloScale }],
              opacity: outerHaloOpacity,
            },
          ]}
        />

        {/* Central Logo Container with Rounded Sides and Defined Border Width */}
        <Animated.View
          style={[
            styles.logoContainer,
            {
              backgroundColor: isDark ? theme.surfaceElevated : "#FFFFFF",
              borderColor: theme.primary,
              shadowColor: isDark ? "#000000" : theme.primary,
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
                color: theme.textSecondary,
                opacity: textOpacity,
              },
            ]}
          >
            Driver Portal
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

  outerHaloRing: {
    position: "absolute",
    width: 224,
    height: 94,
    borderRadius: 32,
    borderWidth: 2,
    zIndex: 1,
  },

  logoContainer: {
    paddingHorizontal: 26,
    paddingVertical: 14,
    borderRadius: 26,
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    zIndex: 2,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 6,
  },

  logoImage: {
    width: 156,
    height: 52,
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