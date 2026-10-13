export type KycStatus = 'onboarding' | 'under_review' | 'rejected' | 'active' | 'suspended';

export interface KycDocumentItem {
  id?: number;
  document_type: 'driving_licence' | 'identity_card' | 'pan_card' | 'police_clearance' | string;
  document_url?: string;
  back_document_url?: string;
  document_number?: string;
  issue_date?: string;
  expiry_date?: string;
  status: 'pending' | 'verified' | 'rejected';
  front_view_url?: string;
  back_view_url?: string;
  rejection_note?: string;
  created_at?: string;
}

export interface KycState {
  driver_id: number;
  user_id: number;
  status: KycStatus;
  name: string;
  email: string;
  phone: string | null;
  date_of_birth: string | null;
  gender: 'male' | 'female' | 'other' | null;
  address: string | null;
  kyc_current_step: number;
  rejection_reason: string | null;
  rejected_fields: string[] | null;
  selfie_url: string | null;
  selfie_view_url?: string | null;
  nominee_name: string | null;
  nominee_relationship: string | null;
  nominee_relation?: string | null;
  nominee_dob: string | null;
  nominee_phone?: string | null;
  nominee_id_url: string | null;
  nominee_id_view_url?: string | null;
  documents: KycDocumentItem[];
}

export interface KycStateResponse {
  success: boolean;
  message: string;
  data: KycState;
}

export interface KycUploadUrlResponse {
  success: boolean;
  data: {
    uploadUrl: string;
    key?: string;
    fileKey?: string;
    publicUrl?: string;
    expiresIn?: number;
  };
}

export interface IndianAddressPayload {
  house?: string;
  street?: string;
  district: string;
  state: string;
  pincode: string;
  formatted?: string;
  city?: string;
}

export interface KycPersonalPayload {
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
  address: string | IndianAddressPayload;
  name?: string;
  email?: string;
}

export interface KycSelfiePayload {
  selfie_url: string;
  selfieUrl?: string;
}

export interface KycDocumentPayload {
  front_image_url: string;
  back_image_url?: string;
  document_number?: string;
  issue_date?: string;
  expiry_date?: string;
  license_types?: string[];
  id_sub_type?: 'aadhaar' | 'voter_id';
}

export interface KycNomineePayload {
  nominee_name: string;
  nominee_relationship: string;
  nominee_relation?: string;
  nominee_dob?: string;
  nominee_phone?: string;
  nominee_id_url?: string;
}
