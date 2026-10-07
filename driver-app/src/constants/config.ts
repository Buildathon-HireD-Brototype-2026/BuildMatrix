import { Platform } from "react-native";

const resolveApiBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_BASE_URL) {
    return process.env.EXPO_PUBLIC_API_BASE_URL;
  }

  // Running on Web / Browser (e.g. localhost:8081)
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.location?.hostname) {
      const hostname = window.location.hostname;
      return `http://${hostname}:5000/api/v1`;
    }
    return "http://localhost:5000/api/v1";
  }

  // Android emulator maps 10.0.2.2 to host machine's localhost
  if (Platform.OS === "android") {
    return "http://10.0.2.2:5000/api/v1";
  }

  // iOS simulator or default fallback
  return "http://localhost:5000/api/v1";
};

export const API_BASE_URL = resolveApiBaseUrl();