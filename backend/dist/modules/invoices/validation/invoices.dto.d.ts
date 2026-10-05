export declare class GenerateInvoiceDto {
    company_id: number;
    month: number;
    year: number;
}
export declare class VerifyInvoiceDto {
    status: 'approved' | 'rejected';
    comments?: string;
}
