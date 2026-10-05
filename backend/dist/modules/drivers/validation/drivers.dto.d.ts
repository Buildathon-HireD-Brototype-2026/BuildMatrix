export declare class CreateDriverProfileDto {
    user_id: number;
    date_of_birth?: string;
    license_number?: string;
    license_expiry?: string;
    license_type: 'bike' | 'car' | 'heavy_vehicle' | 'three_wheeler';
}
export declare class UploadDocumentDto {
    document_type: 'license' | 'identity';
    document_url: string;
    expiry_date?: string;
}
