import { api, getAccessToken } from '../../../services/api';
import type { CompanyInvoice, CompanyInvoiceDetails } from '../types';

export const companyInvoicesService = {
  /**
   * Fetch all invoices for the authenticated company.
   * Endpoint: GET /api/v1/company/invoices
   */
  async list(signal?: AbortSignal): Promise<CompanyInvoice[]> {
    const res = await api.get('/company/invoices', { signal });
    if (res.data && Array.isArray(res.data.data)) {
      return res.data.data;
    }
    if (Array.isArray(res.data)) {
      return res.data;
    }
    throw new Error('The invoices response could not be read. Please try again.');
  },

  /**
   * Fetch invoice details with line items and linked statement info.
   * Endpoint: GET /api/v1/company/invoices/:invoiceId
   */
  async getById(id: string | number, signal?: AbortSignal): Promise<CompanyInvoiceDetails> {
    const res = await api.get(`/company/invoices/${encodeURIComponent(id)}`, { signal });
    if (res.data && res.data.data) {
      return res.data.data;
    }
    return res.data;
  },

  /**
   * Submit offline payment proof (UTR, payment date, and transaction receipt).
   * Endpoint: POST /api/v1/company/invoices/:invoiceId/payment
   */
  async submitPaymentProof(
    invoiceId: string | number,
    formData: FormData,
  ): Promise<CompanyInvoiceDetails> {
    const res = await api.post(`/company/invoices/${encodeURIComponent(invoiceId)}/payment`, formData);
    if (res.data && res.data.data) {
      return res.data.data;
    }
    return res.data;
  },

  /**
   * Build the download / view URL for an attached payment receipt.
   * Appends current JWT token query parameter so direct <img> or tab links authenticate.
   */
  getReceiptUrl(invoiceId: string | number): string {
    const base = `/api/v1/company/invoices/${encodeURIComponent(invoiceId)}/receipt`;
    const token = getAccessToken();
    return token ? `${base}?token=${encodeURIComponent(token)}` : base;
  },

  /**
   * Securely download the payment receipt as a blob with Authorization header.
   */
  async downloadReceipt(invoiceId: string | number, filename = 'bank-receipt.pdf'): Promise<void> {
    const res = await api.get(`/company/invoices/${encodeURIComponent(invoiceId)}/receipt`, {
      responseType: 'blob',
    });
    const contentType = (res.headers['content-type'] as string) || 'application/octet-stream';
    const blob = new Blob([res.data], { type: contentType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  },

  /**
   * Securely fetch receipt blob and create an in-memory Object URL for preview/viewing.
   */
  async viewReceiptBlob(invoiceId: string | number): Promise<string> {
    const res = await api.get(`/company/invoices/${encodeURIComponent(invoiceId)}/receipt`, {
      responseType: 'blob',
    });
    const contentType = (res.headers['content-type'] as string) || 'application/octet-stream';
    const blob = new Blob([res.data], { type: contentType });
    return window.URL.createObjectURL(blob);
  },
};
