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

const isPrivateLanHost = (host: string): boolean => {
  if (!host) return false;
  if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0") return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  return false;
};

const extractHostFromUrl = (url: string): string | null => {
  try {
    const match = url.match(/^https?:\/\/([^:/]+)/i);
    return match ? match[1] : null;
  } catch {
    return null;
  }
};

const replaceHostInUrl = (url: string, newHost: string): string => {
  return url.replace(/^(https?:\/\/)([^:/]+)/i, `$1${newHost}`);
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

  // 2. Discover active Metro bundler host LAN IP from Expo Constants (the live IP the device is communicating with right now)
  const candidateUris = [
    Constants.expoConfig?.hostUri,
    (Constants as any).expoGoConfig?.debuggerHost,
    (Constants as any).manifest?.debuggerHost,
    (Constants as any).manifest2?.extra?.expoClient?.hostUri,
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost,
    Constants.linkingUri,
    (Constants as any).experienceUrl,
  ];

  let metroHost: string | null = null;
  for (const uri of candidateUris) {
    const host = extractHostFromUri(uri);
    if (host) {
      metroHost = host;
      break;
    }
  }

  // 3. Handle explicit EXPO_PUBLIC_API_BASE_URL if configured
  if (envUrl) {
    const envHost = extractHostFromUrl(envUrl);

    // If it's a public domain (production URL e.g. api.hired.com, ngrok, cloudflare tunnel), use it directly
    if (envHost && !isPrivateLanHost(envHost)) {
      console.log(`🌐 [Driver App Config] Using production API URL: ${envUrl}`);
      return envUrl;
    }

    // If it's a private LAN host or localhost, align with the active Metro host if available
    if (metroHost) {
      if (envHost && envHost !== metroHost) {
        console.warn(
          `⚠️ [Driver App Config] EXPO_PUBLIC_API_BASE_URL host (${envHost}) differs from active Metro host (${metroHost}). Auto-aligning to active host to prevent network timeout.`
        );
      }
      const alignedUrl = replaceHostInUrl(envUrl, metroHost);
      console.log(`🌐 [Driver App Config] Using auto-aligned API URL: ${alignedUrl}`);
      return alignedUrl;
    }

    // If on Android Emulator and host is localhost/127.0.0.1, fallback to 10.0.2.2
    if (Platform.OS === "android" && (!envHost || envHost === "localhost" || envHost === "127.0.0.1")) {
      const emulatorUrl = replaceHostInUrl(envUrl, "10.0.2.2");
      console.log(`🌐 [Driver App Config] Using Android Emulator fallback: ${emulatorUrl}`);
      return emulatorUrl;
    }

    console.log(`🌐 [Driver App Config] Using explicit EXPO_PUBLIC_API_BASE_URL: ${envUrl}`);
    return envUrl;
  }

  // 4. No envUrl provided: auto-construct using Metro host
  if (metroHost) {
    const autoUrl = `http://${metroHost}:5000/api/v1`;
    console.log(`🌐 [Driver App Config] Auto-detected Metro LAN API URL: ${autoUrl}`);
    return autoUrl;
  }

  // 5. Android Studio Emulator fallback (10.0.2.2 maps to host machine localhost)
  if (Platform.OS === "android") {
    console.warn(
      "⚠️ [Driver App Config] Could not auto-detect LAN host from Expo. Falling back to 10.0.2.2 (Android Emulator)."
    );
    return "http://10.0.2.2:5000/api/v1";
  }

  // 6. iOS simulator / default fallback
  return "http://localhost:5000/api/v1";
};

export const API_BASE_URL = resolveApiBaseUrl();
console.log(`🌐 [Driver App Config] API_BASE_URL: ${API_BASE_URL} (Platform: ${Platform.OS})`);