export type LicenseType = 'bike' | 'car' | 'heavy_vehicle' | 'three_wheeler';
export type DriverStatus = 'active' | 'inactive' | 'blocked' | 'pending';
export type DocumentType = 'license' | 'identity';
export interface DriverProfileDetail {
    driver: any;
    documents: any[];
}
