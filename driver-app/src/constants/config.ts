import { Platform } from "react-native";
import Constants from "expo-constants";

const extractHostFromUri = (uri: string | null | undefined): string | null => {
  if (!uri) return null;
  // Strip protocol prefix (e.g. exp:// or http://)
  const cleaned = uri.replace(/^[a-zA-Z]+:\/\//, "");
  const host = cleaned.split(":")[0]?.split("/")[0]?.trim();
  if (!host) return null;
  // 0.0.0.0, 127.0.0.1, and localhost are not routable remote endpoints from a mobile device
  if (host === "0.0.0.0" || host === "127.0.0.1" || host === "localhost") {
    return null;
  }
  return host;
};

const resolveApiBaseUrl = (): string => {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

  // 1. Running on Web / Browser
  if (Platform.OS === "web") {
    if (envUrl) {
      return envUrl.replace("0.0.0.0", "localhost");
    }
    if (typeof window !== "undefined" && window.location?.hostname) {
      const hostname = window.location.hostname;
      if (hostname && hostname !== "0.0.0.0") {
        return `http://${hostname}:5000/api/v1`;
      }
    }
    return "http://localhost:5000/api/v1";
  }

  // 2. Explicit Environment Variable with remote or LAN IP/domain (not localhost / 0.0.0.0 / 127.0.0.1)
  if (
    envUrl &&
    !envUrl.includes("localhost") &&
    !envUrl.includes("127.0.0.1") &&
    !envUrl.includes("0.0.0.0")
  ) {
    console.log(`🌐 [Driver App Config] Using explicit EXPO_PUBLIC_API_BASE_URL: ${envUrl}`);
    return envUrl;
  }

  // 3. Auto-detect Metro bundler's host LAN IP from Expo Constants (works on physical devices over Wi-Fi)
  const candidateUris = [
    Constants.expoConfig?.hostUri,
    (Constants as any).expoGoConfig?.debuggerHost,
    (Constants as any).manifest?.debuggerHost,
    (Constants as any).manifest2?.extra?.expoClient?.hostUri,
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost,
    Constants.linkingUri,
    (Constants as any).experienceUrl,
  ];

  for (const uri of candidateUris) {
    const candidateHost = extractHostFromUri(uri);
    if (candidateHost) {
      console.log(`🌐 [Driver App Config] Auto-detected LAN host from Expo (${uri}): ${candidateHost}`);
      if (envUrl) {
        return envUrl
          .replace("localhost", candidateHost)
          .replace("127.0.0.1", candidateHost)
          .replace("0.0.0.0", candidateHost);
      }
      return `http://${candidateHost}:5000/api/v1`;
    }
  }

  // 4. Android Studio Emulator fallback (10.0.2.2 maps to host machine localhost)
  if (Platform.OS === "android") {
    console.warn(
      "⚠️ [Driver App Config] Could not auto-detect LAN host from Expo. Falling back to 10.0.2.2 (Android Emulator).",
    );
    if (envUrl) {
      return envUrl
        .replace("localhost", "10.0.2.2")
        .replace("127.0.0.1", "10.0.2.2")
        .replace("0.0.0.0", "10.0.2.2");
    }
    return "http://10.0.2.2:5000/api/v1";
  }

  // 5. iOS simulator or default fallback
  return envUrl || "http://localhost:5000/api/v1";
};

export const API_BASE_URL = resolveApiBaseUrl();
console.log(`🌐 [Driver App Config] API_BASE_URL: ${API_BASE_URL} (Platform: ${Platform.OS})`);