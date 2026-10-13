export type LicenseType = 'bike' | 'car' | 'heavy_vehicle' | 'three_wheeler';
export type DriverStatus = 'active' | 'inactive' | 'blocked' | 'pending';
export type DocumentType = 'license' | 'identity' | 'selfie';

export interface DriverProfileDetail {
  driver: any;
  documents: any[];
}

export interface FileUploadData {
  originalFilename: string;
  storedFilename: string;
  mimeType: string;
  fileSize: number;
  documentType: DocumentType;
  expiryDate?: string;
}

