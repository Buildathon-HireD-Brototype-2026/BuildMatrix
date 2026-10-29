export type StatementStatus = 
  | 'draft' 
  | 'pending_verification' 
  | 'verified' 
  | 'published' 
  // Backwards-compatibility aliases during transition:
  | 'pending_second_verification' 
  | 'sent'
  | 'rejected';

export type InvoiceStatus = StatementStatus;

export interface InvoiceDetail {
  statement: any;
  trips: any[];
  verifications: any[];
}
