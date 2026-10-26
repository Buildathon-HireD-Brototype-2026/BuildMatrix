export type InvoiceStatus = 'draft' | 'pending_second_verification' | 'verified' | 'sent' | 'rejected' | 'published';

export interface InvoiceDetail {
  statement: any;
  trips: any[];
  verifications: any[];
}
