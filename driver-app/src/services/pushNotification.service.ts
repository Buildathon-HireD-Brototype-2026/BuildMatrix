import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { api } from "./api";

// Remote push notifications and native notification channel managers were removed from Expo Go on Android in SDK 53+.
// In development builds (eas build / npx expo run:android) or standalone APKs, native push channels work completely.
const isExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  (Constants as any).appOwnership === "expo";

/**
 * Configure how notifications appear when the app is in the foreground
 */
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch (err) {
  // Gracefully ignored on platforms without native notification handlers
}

/**
 * Set up the Android notification channel for KYC alerts.
 * Must be called before registering for push tokens.
 */
async function setupAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android" || isExpoGo) return;
  try {
    await Notifications.setNotificationChannelAsync("kyc-alerts", {
      name: "KYC Status Alerts",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#5055F7",
      sound: "default",
      enableVibrate: true,
      showBadge: true,
      description: "Notifications for KYC approval and rejection status updates",
    });
  } catch (err) {
    if (!isExpoGo) {
      console.warn("[Push] Android channel setup skipped:", err);
    }
  }
}

/**
 * Request permission and get the Expo push token.
 * Returns null if the device doesn't support push or permission is denied.
 */
export async function registerForPushNotifications(): Promise<string | null> {
  // Push notifications require service workers/VAPID on web, physical devices, and development builds (not Expo Go)
  if (Platform.OS === "web" || !Device.isDevice || isExpoGo) {
    return null;
  }

  await setupAndroidChannel();

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    console.log("[Push] Permission not granted");
    return null;
  }

  try {
    const tokenData = await Notifications.getExpoPushTokenAsync();
    return tokenData.data; // e.g. "ExponentPushToken[xxxxxxxxxxxxxxxxxxxx]"
  } catch (err) {
    console.warn("[Push] Failed to get push token:", err);
    return null;
  }
}

/**
 * Save the push token to the backend.
 * Silently swallows errors so it never blocks app startup.
 */
export async function savePushTokenToBackend(token: string): Promise<void> {
  try {
    await api.post("/driver/push-token", { expo_push_token: token });
    console.log("[Push] Token saved to backend ✅");
  } catch (err) {
    console.warn("[Push] Failed to save token to backend:", err);
  }
}

/**
 * Full registration flow — call this once after the user logs in.
 */
export async function initPushNotifications(): Promise<void> {
  const token = await registerForPushNotifications();
  if (token) {
    await savePushTokenToBackend(token);
  }
}
