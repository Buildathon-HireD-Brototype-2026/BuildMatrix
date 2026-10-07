import { Platform } from "react-native";
import Constants from "expo-constants";

const resolveApiBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_BASE_URL) {
    return process.env.EXPO_PUBLIC_API_BASE_URL;
  }

  // Running on Web / Browser (e.g. http://localhost:8081 or http://<ip>:8081)
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.location?.hostname) {
      const hostname = window.location.hostname;
      return `http://${hostname}:5000/api/v1`;
    }
    return "http://localhost:5000/api/v1";
  }

  // Running on Mobile (Expo Go on physical device or emulator)
  // Expo Constants hostUri contains the IP of the machine running Metro bundler & backend
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest?.debuggerHost ||
    (Constants as any).manifest2?.extra?.expoClient?.hostUri;

  if (hostUri) {
    const hostIp = hostUri.split(":")[0];
    if (hostIp && hostIp !== "localhost" && hostIp !== "127.0.0.1") {
      return `http://${hostIp}:5000/api/v1`;
    }
  }

  // Android Studio Emulator maps 10.0.2.2 to host machine's localhost
  if (Platform.OS === "android") {
    return "http://10.0.2.2:5000/api/v1";
  }

  // iOS simulator or default fallback
  return "http://localhost:5000/api/v1";
};

export const API_BASE_URL = resolveApiBaseUrl();
console.log(`🌐 [Driver App Config] API_BASE_URL: ${API_BASE_URL} (Platform: ${Platform.OS})`);