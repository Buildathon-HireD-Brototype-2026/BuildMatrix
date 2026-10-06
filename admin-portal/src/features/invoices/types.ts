export interface Invoice {
  id: string;
  invoiceNumber: string;
  companyId: string;
  companyName: string;
  periodStart: string;
  periodEnd: string;
  totalAmount: number;
  status: 'DRAFT' | 'ISSUED' | 'PAID' | 'OVERDUE' | 'CANCELLED';
  dueDate: string;
  pdfUrl?: string;
}
