/**
 * Indian Formatting & Validation Utilities
 * Follows Indian Standard for Dates (DD/MM/YYYY) & Postal Addresses
 */

/**
 * Converts numeric amount into formatted Indian Rupee representation (e.g. ₹12,450.00)
 */
export function formatIndianCurrency(amount: number | string = 0): string {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Converts ISO date (YYYY-MM-DD) or Date object to Indian Standard format (DD/MM/YYYY)
 */
export function formatToIndianDate(dateStr?: string | null): string {
  if (!dateStr) return "";
  const clean = dateStr.trim();
  // Already in DD/MM/YYYY
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) return clean;
  // In YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
    const parts = clean.substring(0, 10).split("-");
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return clean;
}

/**
 * Converts Indian Standard format (DD/MM/YYYY) to ISO (YYYY-MM-DD) for database storage
 */
export function parseIndianDateToIso(indianDate?: string | null): string {
  if (!indianDate) return "";
  const clean = indianDate.trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) {
    const [d, m, y] = clean.split("/");
    return `${y}-${m}-${d}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  return clean;
}

/**
 * Formats user typing into DD/MM/YYYY with automatic slash insertion
 */
export function maskIndianDateInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
}

/**
 * Validates Indian date and calculates exact age in years
 */
export function validateDateAndAge(dateStr: string): {
  isValid: boolean;
  age: number | null;
  error?: string;
} {
  const clean = dateStr.trim();
  if (!clean) {
    return { isValid: false, age: null, error: "Date is required" };
  }

  let year: number;
  let month: number;
  let day: number;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) {
    const parts = clean.split("/").map(Number);
    day = parts[0];
    month = parts[1];
    year = parts[2];
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const parts = clean.split("-").map(Number);
    year = parts[0];
    month = parts[1];
    day = parts[2];
  } else {
    return { isValid: false, age: null, error: "Please enter date in DD/MM/YYYY format" };
  }

  // Basic boundary checks
  if (month < 1 || month > 12) {
    return { isValid: false, age: null, error: "Month must be between 01 and 12" };
  }
  if (day < 1 || day > 31) {
    return { isValid: false, age: null, error: "Day must be between 01 and 31" };
  }
  if (year < 1920 || year > new Date().getFullYear()) {
    return { isValid: false, age: null, error: "Please enter a valid year" };
  }

  const dateObj = new Date(year, month - 1, day);
  if (
    dateObj.getFullYear() !== year ||
    dateObj.getMonth() !== month - 1 ||
    dateObj.getDate() !== day
  ) {
    return { isValid: false, age: null, error: "Invalid calendar date" };
  }

  // Calculate age
  const today = new Date();
  let age = today.getFullYear() - year;
  const mDiff = today.getMonth() - (month - 1);
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < day)) {
    age--;
  }

  return { isValid: true, age };
}

/**
 * Structured Indian Address interface
 */
export interface ParsedIndianAddress {
  house: string;
  street: string;
  city?: string;
  district: string;
  state: string;
  pincode: string;
  formatted: string;
}

/**
 * Safely parse address whether it is a JSON string, an object, or freeform text
 */
export function parseStoredAddress(stored?: string | null): ParsedIndianAddress {
  const fallback: ParsedIndianAddress = {
    house: "",
    street: "",
    city: "",
    district: "",
    state: "Kerala",
    pincode: "",
    formatted: "",
  };

  if (!stored) return fallback;

  try {
    const obj = JSON.parse(stored);
    if (typeof obj === "object" && obj !== null) {
      const house = obj.house || "";
      const street = obj.street || "";
      const city = obj.city || "";
      const district = obj.district || obj.city || "";
      const state = obj.state || "Kerala";
      const pincode = obj.pincode || "";
      const parts = [house, street, city && city !== district ? city : "", district, state].filter(Boolean);
      const formatted = obj.formatted || (parts.join(", ") + (pincode ? ` - ${pincode}` : ""));
      return { house, street, city, district, state, pincode, formatted };
    }
  } catch {
    // Not JSON — legacy plain string
    const str = stored.trim();
    return {
      house: "",
      street: str,
      district: "",
      state: "Kerala",
      pincode: "",
      formatted: str,
    };
  }

  return fallback;
}
