export type InvoiceStatus = 'draft' | 'pending_second_verification' | 'verified' | 'sent';
export interface InvoiceDetail {
    statement: any;
    trips: any[];
    verifications: any[];
}
