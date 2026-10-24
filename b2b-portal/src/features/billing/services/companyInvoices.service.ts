import { api } from '../../../services/api';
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
};
