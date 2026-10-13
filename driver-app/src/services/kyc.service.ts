import { api } from "./api";
import { ENDPOINTS } from "../constants/endpoints";
import { API_BASE_URL } from "../constants/config";
import type {
  KycStateResponse,
  KycUploadUrlResponse,
  KycPersonalPayload,
  KycSelfiePayload,
  KycDocumentPayload,
  KycNomineePayload,
} from "../types/kyc";

/**
 * Fetch current KYC progress state, uploaded documents, status, and rejection notes
 */
export const getKycState = async (): Promise<KycStateResponse> => {
  const response = await api.get<KycStateResponse>(ENDPOINTS.KYC.STATE);
  return response.data;
};

/**
 * Request presigned upload URL from backend for Cloudflare R2 direct client upload
 */
export const getKycUploadUrl = async (
  slot: string,
  mimeType: string = "image/jpeg"
): Promise<KycUploadUrlResponse> => {
  const response = await api.post<KycUploadUrlResponse>(
    ENDPOINTS.KYC.UPLOAD_URL,
    { slot, mimeType, mime_type: mimeType }
  );
  return response.data;
};

/**
 * Direct upload of binary file to Cloudflare R2 using presigned PUT URL
 */
export const uploadFileToR2 = async (
  uploadUrl: string,
  localUri: string,
  mimeType: string = "image/jpeg"
): Promise<void> => {
  try {
    let targetUrl = uploadUrl;
    if (targetUrl.startsWith("/")) {
      // Resolve relative URL against API_BASE_URL origin
      const baseOrigin = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
      targetUrl = `${baseOrigin}${targetUrl}`;
    }

    const fileResponse = await fetch(localUri);
    const blob = await fileResponse.blob();

    const uploadResponse = await fetch(targetUrl, {
      method: "PUT",
      headers: {
        "Content-Type": mimeType,
      },
      body: blob,
    });

    if (!uploadResponse.ok) {
      throw new Error(
        `Upload failed with status ${uploadResponse.status}: ${uploadResponse.statusText}`
      );
    }
  } catch (error: any) {
    console.error("❌ [KYC Upload Error]:", error);
    throw new Error(error.message || "Failed to upload document image to secure storage.");
  }
};

/**
 * Step 1: Save Personal Details (DOB, Gender, Address)
 */
export const saveKycPersonal = async (payload: KycPersonalPayload) => {
  const response = await api.post(ENDPOINTS.KYC.STEP_PERSONAL, payload);
  return response.data;
};

/**
 * Step 2: Save Profile Selfie
 */
export const saveKycSelfie = async (payload: KycSelfiePayload) => {
  const response = await api.post(ENDPOINTS.KYC.STEP_SELFIE, payload);
  return response.data;
};

/**
 * Step 3: Save Document Sub-step (driving_licence | identity_card | pan_card | police_clearance)
 */
export const saveKycDocument = async (
  type: string,
  payload: KycDocumentPayload
) => {
  const response = await api.post(ENDPOINTS.KYC.STEP_DOCUMENT(type), payload);
  return response.data;
};

/**
 * Step 4: Save Nominee Details
 */
export const saveKycNominee = async (payload: KycNomineePayload) => {
  const response = await api.post(ENDPOINTS.KYC.STEP_NOMINEE, payload);
  return response.data;
};

/**
 * Step 5: Final Submission for Admin Review
 */
export const submitKyc = async () => {
  const response = await api.post(ENDPOINTS.KYC.SUBMIT);
  return response.data;
};
