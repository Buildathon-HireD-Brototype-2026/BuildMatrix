import { LogBox } from "react-native";

// Suppress known informational warnings in Expo Go & development
LogBox.ignoreLogs([
  "Can't perform a React state update on a component that hasn't mounted yet",
  "[expo-notifications] Push notifications (remote notifications) are unavailable in Expo Go",
  "`expo-notifications` functionality is not fully supported in Expo Go",
  "Failed to get push token",
  '"shadow*" style props are deprecated',
]);

// Filter out noise from Expo Go's built-in SDK 53+ remote notification notices in CLI
const originalWarn = console.warn;
console.warn = (...args: any[]) => {
  const msg = typeof args[0] === "string" ? args[0] : "";
  if (
    msg.includes("unavailable in Expo Go on Android since SDK 53") ||
    msg.includes("not fully supported in Expo Go") ||
    msg.includes("notification.vapidPublicKey")
  ) {
    return;
  }
  originalWarn(...args);
};
