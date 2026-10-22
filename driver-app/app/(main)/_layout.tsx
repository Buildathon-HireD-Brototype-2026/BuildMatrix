import React, { useRef, useEffect } from "react";
import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";

import { useTheme } from "../../src/hooks/useTheme";
import {
  HomeIcon,
  TripsIcon,
  CalendarTabIcon,
  WalletIcon,
  ProfileIcon,
} from "../../src/components/navigation/TabIcons";
import { initPushNotifications } from "../../src/services/pushNotification.service";

export default function MainLayout() {
  const { theme } = useTheme();
  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    // Register for push notifications and save token to backend
    initPushNotifications().catch((err) =>
      console.warn("[Push] Init failed:", err)
    );

    // Listen for notifications received while app is foregrounded
    try {
      notificationListener.current = Notifications.addNotificationReceivedListener?.(
        (notification) => {
          console.log("[Push] Notification received in foreground:", notification.request.content.title);
        }
      ) ?? null;

      // Handle tap on a notification — navigate to the right screen
      responseListener.current = Notifications.addNotificationResponseReceivedListener?.(
        (response) => {
          const data = response.notification.request.content.data as Record<string, string>;
          const type = data?.type;

          if (type === "kyc_approved" || type === "kyc_rejected") {
            // Navigate to the KYC screen so driver sees current status
            router.push("/kyc");
          }
        }
      ) ?? null;
    } catch (err) {
      console.warn("[Push] Failed to register notification listeners:", err);
    }

    return () => {
      try {
        notificationListener.current?.remove();
        responseListener.current?.remove();
      } catch (_) {}
    };
  }, []);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
          borderTopWidth: 1,
          height: Platform.OS === "ios" ? 88 : 68,
          paddingBottom: Platform.OS === "ios" ? 28 : 10,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          marginBottom: 2,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => <HomeIcon color={String(color)} size={22} />,
        }}
      />

      <Tabs.Screen
        name="trips"
        options={{
          title: "Trips",
          tabBarIcon: ({ color }) => <TripsIcon color={String(color)} size={22} />,
        }}
      />

      <Tabs.Screen
        name="calendar"
        options={{
          title: "Calendar",
          tabBarIcon: ({ color }) => <CalendarTabIcon color={String(color)} size={22} />,
        }}
      />

      <Tabs.Screen
        name="wallet"
        options={{
          title: "Wallet",
          tabBarIcon: ({ color }) => <WalletIcon color={String(color)} size={22} />,
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => <ProfileIcon color={String(color)} size={22} />,
        }}
      />
    </Tabs>
  );
}