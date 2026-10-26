import { LogBox } from "react-native";
import { Blob as ExpoBlob } from "expo-blob";

// Install high-performance native expo-blob as globalThis.Blob if available
try {
  if (ExpoBlob) {
    (globalThis as any).Blob = ExpoBlob;
  }
} catch {
  // Gracefully fallback to standard Blob if native module is unlinked
}

// Suppress known informational warnings in Expo Go & development
LogBox.ignoreLogs([
  "Can't perform a React state update on a component that hasn't mounted yet",
  "[expo-notifications] Push notifications (remote notifications) are unavailable in Expo Go",
  "`expo-notifications` functionality is not fully supported in Expo Go",
  "Failed to get push token",
  '"shadow*" style props are deprecated',
  "Response.blob() is using React Native's Blob",
  "ExpoNotificationChannelManager",
  "Android channel setup skipped",
]);

// Filter out noise from Expo Go's built-in SDK 53+ remote notification notices in CLI
const originalWarn = console.warn;
console.warn = (...args: any[]) => {
  const msg = typeof args[0] === "string" ? args[0] : "";
  if (
    msg.includes("unavailable in Expo Go on Android since SDK 53") ||
    msg.includes("not fully supported in Expo Go") ||
    msg.includes("notification.vapidPublicKey") ||
    msg.includes("Response.blob() is using React Native's Blob") ||
    msg.includes("ExpoNotificationChannelManager") ||
    msg.includes("expo-notifications was removed from Expo Go") ||
    msg.includes("[Push]")
  ) {
    return;
  }
  originalWarn(...args);
};
