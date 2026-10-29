export type DriverStatus = 'onboarding' | 'under_review' | 'rejected' | 'active' | 'suspended' | 'blocked' | string;

export interface Driver {
  id: number | string;
  user_id?: number;
  name: string;
  phone: string;
  email?: string;
  license_number?: string;
  status: DriverStatus;
  rejection_reason?: string | null;
  rating?: number;
  totalTrips?: number;
  created_at?: string;
}

export interface KycQueueItem {
  id?: number;
  driver_id: number;
  user_id: number;
  name: string;
  phone: string;
  email: string;
  status: DriverStatus;
  kyc_current_step: number;
  rejection_reason?: string | null;
  rejected_fields?: string[] | null;
  submitted_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface AdminKycDocument {
  id: number;
  document_type: 'driving_licence' | 'identity_card' | 'pan_card' | 'police_clearance' | string;
  document_url: string;
  back_document_url?: string | null;
  document_number?: string | null;
  issue_date?: string | null;
  expiry_date?: string | null;
  status: 'pending' | 'verified' | 'rejected';
  rejection_note?: string | null;
  front_view_url?: string | null;
  back_view_url?: string | null;
}

export interface AdminKycDossier {
  driver_id: number;
  user_id: number;
  name: string;
  email: string;
  phone: string;
  status: DriverStatus;
  date_of_birth?: string | null;
  gender?: string | null;
  address?: string | null;
  kyc_current_step: number;
  rejection_reason?: string | null;
  rejected_fields?: string[] | null;
  selfie_url?: string | null;
  selfie_view_url?: string | null;
  license_types?: string[] | null;
  nominee_name?: string | null;
  nominee_relationship?: string | null;
  nominee_relation?: string | null;
  nominee_dob?: string | null;
  nominee_phone?: string | null;
  nominee_id_url?: string | null;
  nominee_id_view_url?: string | null;
  documents: AdminKycDocument[];
}

export type DriverRosterEffectiveStatus = 'available' | 'booked' | 'leave' | 'unavailable' | 'off_duty';

export interface DriverRosterShift {
  id: number | string;
  start_time: string;
  end_time: string;
  status: string;
  notes?: string | null;
}

export interface DriverRosterTrip {
  id: number | string;
  trip_number: string;
  order_number: string | null;
  pickup_location: string | null;
  drop_location: string | null;
  scheduled_at: string | null;
  requested_time: string | null;
  estimated_duration_minutes: number | null;
  trip_status: string;
}

export interface DriverRosterItem {
  driver_id: number;
  user_id: number;
  name: string;
  phone: string;
  license_number: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  driver_status: string;
  effective_status: DriverRosterEffectiveStatus;
  status_label: string;
  status_summary: string;
  shift?: DriverRosterShift | null;
  trips: DriverRosterTrip[];
}

export interface DriverCalendarDay {
  date: string;
  day_number: number;
  effective_status: DriverRosterEffectiveStatus;
  status_label: string;
  slots: DriverRosterShift[];
  trips: DriverRosterTrip[];
}

export interface DriverCalendarMonth {
  driver: {
    id: number;
    user_id: number;
    name: string;
    phone: string;
    license_number: string | null;
    status: string;
  };
  year: number;
  month: number;
  days: DriverCalendarDay[];
}

