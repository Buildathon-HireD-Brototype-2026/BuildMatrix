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
    const res = await api.get(`/company/invoices/${encodeURIComponent(id)}`, {
      signal,
      params: { _t: Date.now() },
    });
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
   * Appends current JWT token and cache-busting timestamp so browser image cache updates immediately.
   */
  getReceiptUrl(invoiceId: string | number, timestamp?: number | string): string {
    const base = `/api/v1/company/invoices/${encodeURIComponent(invoiceId)}/receipt`;
    const token = getAccessToken();
    const t = timestamp || Date.now();
    const query = [`t=${encodeURIComponent(t)}`];
    if (token) {
      query.push(`token=${encodeURIComponent(token)}`);
    }
    return `${base}?${query.join('&')}`;
  },

  /**
   * Securely download the payment receipt as a blob with Authorization header.
   */
  async downloadReceipt(invoiceId: string | number, filename = 'bank-receipt.pdf', timestamp?: number | string): Promise<void> {
    const res = await api.get(`/company/invoices/${encodeURIComponent(invoiceId)}/receipt`, {
      responseType: 'blob',
      params: { _t: timestamp || Date.now() },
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
  async viewReceiptBlob(invoiceId: string | number, timestamp?: number | string): Promise<string> {
    const res = await api.get(`/company/invoices/${encodeURIComponent(invoiceId)}/receipt`, {
      responseType: 'blob',
      params: { _t: timestamp || Date.now() },
    });
    const contentType = (res.headers['content-type'] as string) || 'application/octet-stream';
    const blob = new Blob([res.data], { type: contentType });
    return window.URL.createObjectURL(blob);
  },
};
