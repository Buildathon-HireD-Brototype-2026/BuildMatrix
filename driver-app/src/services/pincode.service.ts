import { api } from "./api";
import { ENDPOINTS } from "../constants/endpoints";

/**
 * Hybrid Indian PIN Code Lookup Service
 * Resolves 6-digit PIN code to State & District using:
 * 1. Primary: Backend Caching Proxy (/api/v1/drivers/kyc/pincode/:pincode) - never calls third-party APIs directly
 * 2. Secondary: Offline PIN Prefix Hierarchy Mapping (works 100% offline without network)
 */

export interface PincodeLookupResult {
  pincode: string;
  state: string;
  district: string;
  localities?: string[];
  source: "backend_cache" | "offline_prefix";
}

/**
 * Offline postal prefix map covering all Indian postal circles & key sorting zones
 */
const OFFLINE_PIN_PREFIX_MAP: Record<string, { state: string; district: string }> = {
  // Kerala
  "682": { state: "Kerala", district: "Ernakulam (Kochi)" },
  "683": { state: "Kerala", district: "Ernakulam (Kochi)" },
  "684": { state: "Kerala", district: "Ernakulam (Kochi)" },
  "685": { state: "Kerala", district: "Idukki" },
  "686": { state: "Kerala", district: "Kottayam" },
  "688": { state: "Kerala", district: "Alappuzha" },
  "689": { state: "Kerala", district: "Pathanamthitta" },
  "680": { state: "Kerala", district: "Thrissur" },
  "690": { state: "Kerala", district: "Alappuzha" },
  "691": { state: "Kerala", district: "Kollam" },
  "695": { state: "Kerala", district: "Thiruvananthapuram" },
  "670": { state: "Kerala", district: "Kannur" },
  "671": { state: "Kerala", district: "Kasaragod" },
  "673": { state: "Kerala", district: "Kozhikode (Calicut)" },
  "676": { state: "Kerala", district: "Malappuram" },
  "678": { state: "Kerala", district: "Palakkad" },
  "679": { state: "Kerala", district: "Palakkad" },

  // Tamil Nadu
  "600": { state: "Tamil Nadu", district: "Chennai" },
  "601": { state: "Tamil Nadu", district: "Tiruvallur" },
  "602": { state: "Tamil Nadu", district: "Kanchipuram" },
  "603": { state: "Tamil Nadu", district: "Chengalpattu" },
  "605": { state: "Tamil Nadu", district: "Viluppuram" },
  "620": { state: "Tamil Nadu", district: "Tiruchirappalli" },
  "624": { state: "Tamil Nadu", district: "Dindigul" },
  "625": { state: "Tamil Nadu", district: "Madurai" },
  "627": { state: "Tamil Nadu", district: "Tirunelveli" },
  "628": { state: "Tamil Nadu", district: "Thoothukudi" },
  "629": { state: "Tamil Nadu", district: "Kanyakumari" },
  "632": { state: "Tamil Nadu", district: "Vellore" },
  "635": { state: "Tamil Nadu", district: "Krishnagiri" },
  "636": { state: "Tamil Nadu", district: "Salem" },
  "638": { state: "Tamil Nadu", district: "Erode" },
  "641": { state: "Tamil Nadu", district: "Coimbatore" },
  "642": { state: "Tamil Nadu", district: "Tiruppur" },
  "643": { state: "Tamil Nadu", district: "Nilgiris" },

  // Karnataka
  "560": { state: "Karnataka", district: "Bengaluru Urban" },
  "561": { state: "Karnataka", district: "Bengaluru Rural" },
  "562": { state: "Karnataka", district: "Ramanagara" },
  "563": { state: "Karnataka", district: "Kolar" },
  "570": { state: "Karnataka", district: "Mysuru" },
  "571": { state: "Karnataka", district: "Chamarajanagara" },
  "572": { state: "Karnataka", district: "Tumakuru" },
  "573": { state: "Karnataka", district: "Hassan" },
  "574": { state: "Karnataka", district: "Dakshina Kannada (Mangaluru)" },
  "575": { state: "Karnataka", district: "Dakshina Kannada (Mangaluru)" },
  "576": { state: "Karnataka", district: "Udupi" },
  "577": { state: "Karnataka", district: "Shivamogga" },
  "580": { state: "Karnataka", district: "Dharwad (Hubballi)" },
  "581": { state: "Karnataka", district: "Uttara Kannada" },
  "583": { state: "Karnataka", district: "Ballari" },
  "585": { state: "Karnataka", district: "Kalaburagi" },
  "586": { state: "Karnataka", district: "Vijayapura" },
  "590": { state: "Karnataka", district: "Belagavi" },

  // Maharashtra
  "400": { state: "Maharashtra", district: "Mumbai City" },
  "401": { state: "Maharashtra", district: "Thane" },
  "410": { state: "Maharashtra", district: "Pune" },
  "411": { state: "Maharashtra", district: "Pune" },
  "412": { state: "Maharashtra", district: "Pune" },
  "413": { state: "Maharashtra", district: "Solapur" },
  "414": { state: "Maharashtra", district: "Ahmednagar" },
  "415": { state: "Maharashtra", district: "Satara" },
  "416": { state: "Maharashtra", district: "Kolhapur" },
  "421": { state: "Maharashtra", district: "Thane" },
  "422": { state: "Maharashtra", district: "Nashik" },
  "424": { state: "Maharashtra", district: "Dhule" },
  "425": { state: "Maharashtra", district: "Jalgaon" },
  "431": { state: "Maharashtra", district: "Aurangabad (Chhatrapati Sambhaji Nagar)" },
  "440": { state: "Maharashtra", district: "Nagpur" },
  "444": { state: "Maharashtra", district: "Amravati" },

  // Delhi
  "110": { state: "Delhi", district: "New Delhi" },

  // Telangana
  "500": { state: "Telangana", district: "Hyderabad" },
  "501": { state: "Telangana", district: "Ranga Reddy" },
  "502": { state: "Telangana", district: "Sangareddy" },
  "503": { state: "Telangana", district: "Nizamabad" },
  "505": { state: "Telangana", district: "Karimnagar" },
  "506": { state: "Telangana", district: "Warangal" },
  "507": { state: "Telangana", district: "Khammam" },

  // Andhra Pradesh
  "515": { state: "Andhra Pradesh", district: "Ananthapuramu" },
  "516": { state: "Andhra Pradesh", district: "YSR Kadapa" },
  "517": { state: "Andhra Pradesh", district: "Tirupati" },
  "518": { state: "Andhra Pradesh", district: "Kurnool" },
  "520": { state: "Andhra Pradesh", district: "NTR (Vijayawada)" },
  "521": { state: "Andhra Pradesh", district: "Krishna" },
  "522": { state: "Andhra Pradesh", district: "Guntur" },
  "524": { state: "Andhra Pradesh", district: "Sri Potti Sriramulu Nellore" },
  "530": { state: "Andhra Pradesh", district: "Visakhapatnam" },
  "533": { state: "Andhra Pradesh", district: "Kakinada" },

  // Uttar Pradesh
  "201": { state: "Uttar Pradesh", district: "Ghaziabad" },
  "202": { state: "Uttar Pradesh", district: "Aligarh" },
  "203": { state: "Uttar Pradesh", district: "Bulandshahr" },
  "208": { state: "Uttar Pradesh", district: "Kanpur Nagar" },
  "209": { state: "Uttar Pradesh", district: "Kanpur Dehat" },
  "211": { state: "Uttar Pradesh", district: "Prayagraj" },
  "221": { state: "Uttar Pradesh", district: "Varanasi" },
  "226": { state: "Uttar Pradesh", district: "Lucknow" },
  "243": { state: "Uttar Pradesh", district: "Bareilly" },
  "244": { state: "Uttar Pradesh", district: "Moradabad" },
  "250": { state: "Uttar Pradesh", district: "Meerut" },
  "281": { state: "Uttar Pradesh", district: "Mathura" },
  "282": { state: "Uttar Pradesh", district: "Agra" },

  // West Bengal
  "700": { state: "West Bengal", district: "Kolkata" },
  "711": { state: "West Bengal", district: "Howrah" },
  "712": { state: "West Bengal", district: "Hooghly" },
  "713": { state: "West Bengal", district: "Paschim Bardhaman" },
  "734": { state: "West Bengal", district: "Darjeeling" },

  // Gujarat
  "380": { state: "Gujarat", district: "Ahmedabad" },
  "382": { state: "Gujarat", district: "Gandhinagar" },
  "390": { state: "Gujarat", district: "Vadodara" },
  "395": { state: "Gujarat", district: "Surat" },
  "360": { state: "Gujarat", district: "Rajkot" },

  // Rajasthan
  "302": { state: "Rajasthan", district: "Jaipur" },
  "305": { state: "Rajasthan", district: "Ajmer" },
  "313": { state: "Rajasthan", district: "Udaipur" },
  "324": { state: "Rajasthan", district: "Kota" },
  "342": { state: "Rajasthan", district: "Jodhpur" },

  // Haryana
  "122": { state: "Haryana", district: "Gurugram" },
  "121": { state: "Haryana", district: "Faridabad" },
  "131": { state: "Haryana", district: "Sonipat" },
  "132": { state: "Haryana", district: "Panipat" },
  "133": { state: "Haryana", district: "Ambala" },
  "134": { state: "Haryana", district: "Panchkula" },

  // Punjab
  "141": { state: "Punjab", district: "Ludhiana" },
  "143": { state: "Punjab", district: "Amritsar" },
  "144": { state: "Punjab", district: "Jalandhar" },
  "147": { state: "Punjab", district: "Patiala" },
  "140": { state: "Punjab", district: "Mohali (SAS Nagar)" },

  // Chandigarh
  "160": { state: "Chandigarh", district: "Chandigarh" },

  // Madhya Pradesh
  "452": { state: "Madhya Pradesh", district: "Indore" },
  "456": { state: "Madhya Pradesh", district: "Ujjain" },
  "462": { state: "Madhya Pradesh", district: "Bhopal" },
  "474": { state: "Madhya Pradesh", district: "Gwalior" },
  "482": { state: "Madhya Pradesh", district: "Jabalpur" },

  // Bihar
  "800": { state: "Bihar", district: "Patna" },
  "823": { state: "Bihar", district: "Gaya" },
  "842": { state: "Bihar", district: "Muzaffarpur" },
  "854": { state: "Bihar", district: "Purnia" },

  // Odisha
  "751": { state: "Odisha", district: "Khordha (Bhubaneswar)" },
  "753": { state: "Odisha", district: "Cuttack" },
  "769": { state: "Odisha", district: "Sundergarh" },

  // Assam
  "781": { state: "Assam", district: "Kamrup Metropolitan (Guwahati)" },
  "786": { state: "Assam", district: "Dibrugarh" },
};

/**
 * 2-digit Circle to State Fallback (General Circle)
 */
const CIRCLE_FALLBACK: Record<string, string> = {
  "11": "Delhi",
  "12": "Haryana",
  "13": "Haryana",
  "14": "Punjab",
  "15": "Punjab",
  "16": "Chandigarh",
  "17": "Himachal Pradesh",
  "18": "Jammu and Kashmir",
  "19": "Jammu and Kashmir",
  "20": "Uttar Pradesh",
  "21": "Uttar Pradesh",
  "22": "Uttar Pradesh",
  "23": "Uttar Pradesh",
  "24": "Uttar Pradesh",
  "25": "Uttar Pradesh",
  "26": "Uttar Pradesh",
  "27": "Uttar Pradesh",
  "28": "Uttar Pradesh",
  "30": "Rajasthan",
  "31": "Rajasthan",
  "32": "Rajasthan",
  "33": "Rajasthan",
  "34": "Rajasthan",
  "36": "Gujarat",
  "37": "Gujarat",
  "38": "Gujarat",
  "39": "Gujarat",
  "40": "Maharashtra",
  "41": "Maharashtra",
  "42": "Maharashtra",
  "43": "Maharashtra",
  "44": "Maharashtra",
  "45": "Madhya Pradesh",
  "46": "Madhya Pradesh",
  "47": "Madhya Pradesh",
  "48": "Madhya Pradesh",
  "49": "Chhattisgarh",
  "50": "Telangana",
  "51": "Andhra Pradesh",
  "52": "Andhra Pradesh",
  "53": "Andhra Pradesh",
  "56": "Karnataka",
  "57": "Karnataka",
  "58": "Karnataka",
  "59": "Karnataka",
  "60": "Tamil Nadu",
  "61": "Tamil Nadu",
  "62": "Tamil Nadu",
  "63": "Tamil Nadu",
  "64": "Tamil Nadu",
  "67": "Kerala",
  "68": "Kerala",
  "69": "Kerala",
  "70": "West Bengal",
  "71": "West Bengal",
  "72": "West Bengal",
  "73": "West Bengal",
  "74": "West Bengal",
  "75": "Odisha",
  "76": "Odisha",
  "77": "Odisha",
  "78": "Assam",
  "79": "Meghalaya",
  "80": "Bihar",
  "81": "Bihar",
  "82": "Jharkhand",
  "83": "Jharkhand",
  "84": "Bihar",
  "85": "Bihar",
};

/**
 * Offline lookup based on 3-digit and 2-digit postal prefix
 */
export function lookupOfflinePincode(pincode: string): PincodeLookupResult | null {
  const clean = pincode.trim();
  if (clean.length < 3) return null;

  const prefix3 = clean.substring(0, 3);
  if (OFFLINE_PIN_PREFIX_MAP[prefix3]) {
    const entry = OFFLINE_PIN_PREFIX_MAP[prefix3];
    return {
      pincode: clean,
      state: entry.state,
      district: entry.district,
      source: "offline_prefix",
    };
  }

  const prefix2 = clean.substring(0, 2);
  if (CIRCLE_FALLBACK[prefix2]) {
    return {
      pincode: clean,
      state: CIRCLE_FALLBACK[prefix2],
      district: "",
      source: "offline_prefix",
    };
  }

  return null;
}

/**
 * Hybrid Lookup:
 * 1. Primary: Calls backend NestJS proxy caching endpoint (/api/v1/drivers/kyc/pincode/:pincode)
 *    - The backend checks In-Memory Cache -> PostgreSQL Table Cache -> India Post API
 *    - Never calls external 3rd-party APIs directly from mobile app
 * 2. Secondary: If network is offline or backend is unreachable, immediately falls back to local offline prefix map
 */
const pincodeMemoryCache = new Map<string, PincodeLookupResult>();

export async function lookupPincodeHybrid(pincode: string): Promise<PincodeLookupResult | null> {
  const clean = pincode.trim();
  if (!/^[1-9][0-9]{5}$/.test(clean)) {
    return null;
  }

  // Fast check: return from client memory cache if already looked up
  const cached = pincodeMemoryCache.get(clean);
  if (cached) {
    return cached;
  }

  // 1. Call Backend Caching Proxy Endpoint
  try {
    const res = await api.get<{
      message: string;
      data: {
        pincode: string;
        state: string;
        district: string;
        localities?: string[];
        source?: string;
      };
    }>(ENDPOINTS.KYC.PINCODE(clean), {
      timeout: 4500,
    });

    if (res?.data?.data?.state) {
      const { state, district, localities } = res.data.data;
      const result: PincodeLookupResult = {
        pincode: clean,
        state,
        district: district || state,
        localities: localities || [],
        source: "backend_cache",
      };
      pincodeMemoryCache.set(clean, result);
      return result;
    }
  } catch {
    // If backend proxy is unreachable or device is offline, gracefully fall back to local offline map
  }

  // 2. Client-side Offline Fallback (zero network needed)
  const offlineResult = lookupOfflinePincode(clean);
  if (offlineResult) {
    pincodeMemoryCache.set(clean, offlineResult);
  }
  return offlineResult;
}
