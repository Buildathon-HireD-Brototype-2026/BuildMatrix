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

export const isPrivateLanHost = (host: string): boolean => {
  if (!host) return false;
  if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0") return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  return false;
};

export const extractHostFromUrl = (url: string): string | null => {
  try {
    const match = url.match(/^https?:\/\/([^:/]+)/i);
    return match ? match[1] : null;
  } catch {
    return null;
  }
};

const replaceHostInUrl = (url: string, newHost: string): string => {
  let res = url.replace(/^(https?:\/\/)([^:/]+)/i, `$1${newHost}`);
  if ((isPrivateLanHost(newHost) || res.includes(":5000")) && res.startsWith("https://")) {
    res = res.replace(/^https:\/\//i, "http://");
  }
  return res;
};

const DEFAULT_PRODUCTION_API_URL = "https://hired-be.sidhartht.online/api/v1";

const resolveApiBaseUrl = (): string => {
  let envUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (envUrl && envUrl.includes(":5000") && envUrl.startsWith("https://")) {
    envUrl = envUrl.replace(/^https:\/\//i, "http://");
  }

  // 1. Running on Web / Browser
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.location?.hostname) {
      const hostname = window.location.hostname;
      // If browser is open at localhost or 127.0.0.1, always target localhost:5000 to prevent stale LAN IP timeouts
      if (hostname === "localhost" || hostname === "127.0.0.1") {
        return "http://localhost:5000/api/v1";
      }
      // If web is opened on a remote / LAN IP (e.g. from a phone browser), point to the same server host
      if (hostname && hostname !== "0.0.0.0") {
        if (envUrl) {
          const envHost = extractHostFromUrl(envUrl);
          if (envHost && !isPrivateLanHost(envHost)) {
            return envUrl; // Live production URL
          }
        }
        return `http://${hostname}:5000/api/v1`;
      }
    }

    if (envUrl) {
      return envUrl.replace("0.0.0.0", "localhost");
    }
    return typeof __DEV__ !== "undefined" && !__DEV__
      ? DEFAULT_PRODUCTION_API_URL
      : "http://localhost:5000/api/v1";
  }

  // 2. In release / standalone builds (non-development), always prioritize valid production URL
  const isDev = typeof __DEV__ !== "undefined" ? __DEV__ : process.env.NODE_ENV !== "production";

  // Discover active Metro bundler host LAN IP from Expo Constants (only relevant in development)
  let metroHost: string | null = null;
  if (isDev) {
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
      const host = extractHostFromUri(uri);
      if (host) {
        metroHost = host;
        break;
      }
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

    // In DEV: If it's a private LAN host or localhost, align with the active Metro host if available
    if (isDev && metroHost) {
      if (envHost && envHost !== metroHost) {
        console.warn(
          `⚠️ [Driver App Config] EXPO_PUBLIC_API_BASE_URL host (${envHost}) differs from active Metro host (${metroHost}). Auto-aligning to active host to prevent network timeout.`
        );
      }
      const alignedUrl = replaceHostInUrl(envUrl, metroHost);
      console.log(`🌐 [Driver App Config] Using auto-aligned API URL: ${alignedUrl}`);
      return alignedUrl;
    }

    // If on Android Emulator in DEV and host is localhost/127.0.0.1, fallback to 10.0.2.2
    if (isDev && Platform.OS === "android" && (!envHost || envHost === "localhost" || envHost === "127.0.0.1")) {
      const emulatorUrl = replaceHostInUrl(envUrl, "10.0.2.2");
      console.log(`🌐 [Driver App Config] Using Android Emulator fallback: ${emulatorUrl}`);
      return emulatorUrl;
    }

    // In release mode without a valid public host in envUrl, fallback to production backend
    if (!isDev && (!envHost || isPrivateLanHost(envHost))) {
      console.warn(`⚠️ [Driver App Config] Private host found in release build. Using production URL.`);
      return DEFAULT_PRODUCTION_API_URL;
    }

    console.log(`🌐 [Driver App Config] Using explicit EXPO_PUBLIC_API_BASE_URL: ${envUrl}`);
    return envUrl;
  }

  // 4. In standalone / release builds, always fallback to live production backend
  if (!isDev) {
    console.log(`🌐 [Driver App Config] Using default production API URL: ${DEFAULT_PRODUCTION_API_URL}`);
    return DEFAULT_PRODUCTION_API_URL;
  }

  // 5. In DEV: Auto-construct using Metro host if available
  if (metroHost) {
    const autoUrl = `http://${metroHost}:5000/api/v1`;
    console.log(`🌐 [Driver App Config] Auto-detected Metro LAN API URL: ${autoUrl}`);
    return autoUrl;
  }

  // 6. In DEV on Android Studio Emulator: fallback to 10.0.2.2
  if (Platform.OS === "android") {
    console.warn(
      "⚠️ [Driver App Config] DEV: Could not auto-detect LAN host from Expo. Falling back to 10.0.2.2 (Android Emulator)."
    );
    return "http://10.0.2.2:5000/api/v1";
  }

  // 7. DEV default fallback
  return "http://localhost:5000/api/v1";
};

export const API_BASE_URL = resolveApiBaseUrl();
console.log(`🌐 [Driver App Config] API_BASE_URL: ${API_BASE_URL} (Platform: ${Platform.OS})`);