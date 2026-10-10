export interface CompanyProfile {
  id: number;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  status: string | null;
}

export type ProfileValues = {
  name: string;
  contact_name: string;
  phone: string;
  address: string;
};
