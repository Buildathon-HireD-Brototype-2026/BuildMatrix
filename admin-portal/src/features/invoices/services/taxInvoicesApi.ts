import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import { TaxInvoice, TaxInvoiceMetrics, VerifyPaymentPayload } from '../types';

export class TaxInvoicesApi {
  /**
   * Normalize an invoice object from backend to frontend TaxInvoice
   */
  public normalizeInvoice(inv: any): TaxInvoice {
    const subtotal = Number(inv?.subtotal_amount ?? inv?.subtotalAmount ?? 0);
    const tax = Number(inv?.tax_amount ?? inv?.taxAmount ?? 0);
    const total = Number(inv?.total_amount ?? inv?.totalAmount ?? subtotal + tax);

    return {
      id: Number(inv?.id ?? inv?._id ?? 0),
      invoice_number: inv?.invoice_number || inv?.invoiceNumber || `INV-${String(inv?.id || '').padStart(6, '0')}`,
      statement_id: inv?.statement_id ? Number(inv.statement_id) : null,
      statement_number: inv?.statement_number || undefined,
      company_id: Number(inv?.company_id ?? 1),
      company_name: inv?.company_name || (inv?.company_id ? `Company #${inv.company_id}` : 'Corporate Partner'),
      company_email: inv?.company_email,
      company_phone: inv?.company_phone,
      company_address: inv?.company_address,
      statement_month: inv?.statement_month ? Number(inv.statement_month) : undefined,
      statement_year: inv?.statement_year ? Number(inv.statement_year) : undefined,
      statement_total_trips: inv?.statement_total_trips ? Number(inv.statement_total_trips) : undefined,
      subtotal_amount: subtotal,
      tax_amount: tax,
      total_amount: total,
      payment_status: inv?.payment_status || 'pending',
      payment_due_date: inv?.payment_due_date || inv?.dueDate,
      payment_reference: inv?.payment_reference || inv?.paymentReference,
      payment_bank_name: inv?.payment_bank_name || inv?.bankName,
      payment_date: inv?.payment_date || inv?.paymentDate,
      payment_receipt_path: inv?.payment_receipt_path || inv?.paymentReceiptPath,
      payment_verified_by: inv?.payment_verified_by ? Number(inv.payment_verified_by) : null,
      payment_verified_at: inv?.payment_verified_at,
      verified_by_name: inv?.verified_by_name,
      payment_notes: inv?.payment_notes || inv?.paymentNotes,
      paid_amount: inv?.paid_amount ? Number(inv.paid_amount) : null,
      items: Array.isArray(inv?.items) ? inv.items : [],
      created_at: inv?.created_at || new Date().toISOString(),
      updated_at: inv?.updated_at || new Date().toISOString(),
    };
  }

  /**
   * Fetches all tax invoices and aggregation metrics.
   * Endpoint: GET /api/v1/admin/invoices/tax-invoices?status=...&search=...
   */
  async getAllTaxInvoices(params?: {
    status?: string;
    search?: string;
  }): Promise<{ invoices: TaxInvoice[]; metrics: TaxInvoiceMetrics }> {
    let raw: any;
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'all') {
      query.append('status', params.status);
    }
    if (params?.search && params.search.trim()) {
      query.append('search', params.search.trim());
    }

    const queryString = query.toString() ? `?${query.toString()}` : '';

    try {
      raw = await apiClient.get<ApiResponse<any> | any>(`/admin/invoices/tax-invoices${queryString}`);
    } catch {
      raw = await apiClient.get<ApiResponse<any> | any>(`/invoices/tax-invoices${queryString}`);
    }

    const payload = raw && typeof raw === 'object' && 'data' in raw && raw.data ? raw.data : raw;
    const rawList = Array.isArray(payload) ? payload : Array.isArray(payload?.invoices) ? payload.invoices : [];
    const invoices = rawList.map((item: any) => this.normalizeInvoice(item));

    const defaultMetrics: TaxInvoiceMetrics = {
      total_invoiced_amount: invoices.reduce((sum: number, i: TaxInvoice) => sum + Number(i.total_amount || 0), 0),
      total_invoices_count: invoices.length,
      pending_verification_count: invoices.filter(
        (i: TaxInvoice) => i.payment_status === 'in_progress' || i.payment_status === 'payment_submitted'
      ).length,
      paid_count: invoices.filter((i: TaxInvoice) => i.payment_status === 'paid').length,
      pending_count: invoices.filter((i: TaxInvoice) => i.payment_status === 'pending').length,
      overdue_count: invoices.filter((i: TaxInvoice) => i.payment_status === 'overdue').length,
    };

    const metrics = payload?.metrics || defaultMetrics;

    return {
      invoices,
      metrics: {
        total_invoiced_amount: Number(metrics.total_invoiced_amount ?? defaultMetrics.total_invoiced_amount),
        total_invoices_count: Number(metrics.total_invoices_count ?? defaultMetrics.total_invoices_count),
        pending_verification_count: Number(metrics.pending_verification_count ?? defaultMetrics.pending_verification_count),
        paid_count: Number(metrics.paid_count ?? defaultMetrics.paid_count),
        pending_count: Number(metrics.pending_count ?? defaultMetrics.pending_count),
        overdue_count: Number(metrics.overdue_count ?? defaultMetrics.overdue_count),
      },
    };
  }

  /**
   * Fetches single tax invoice by ID.
   * Endpoint: GET /api/v1/admin/invoices/tax-invoices/:id
   */
  async getTaxInvoiceById(id: string | number): Promise<TaxInvoice> {
    let raw: any;
    try {
      raw = await apiClient.get<ApiResponse<any> | any>(`/admin/invoices/tax-invoices/${id}`);
    } catch {
      raw = await apiClient.get<ApiResponse<any> | any>(`/invoices/tax-invoices/${id}`);
    }

    const data = raw && typeof raw === 'object' && 'data' in raw && raw.data ? raw.data : raw;
    return this.normalizeInvoice(data);
  }

  /**
   * Verifies an offline payment for an invoice (approve / reject).
   * Endpoint: POST /api/v1/admin/invoices/tax-invoices/:id/verify-payment
   */
  async verifyPayment(id: string | number, payload: VerifyPaymentPayload): Promise<TaxInvoice> {
    let raw: any;
    try {
      raw = await apiClient.post<ApiResponse<any> | any>(
        `/admin/invoices/tax-invoices/${id}/verify-payment`,
        payload
      );
    } catch {
      raw = await apiClient.post<ApiResponse<any> | any>(
        `/invoices/${id}/verify-payment`,
        payload
      );
    }

    const data = raw && typeof raw === 'object' && 'data' in raw && raw.data ? raw.data : raw;
    return this.normalizeInvoice(data);
  }

  /**
   * Downloads receipt file for a tax invoice
   */
  async downloadReceipt(invoiceId: string | number, filename?: string): Promise<void> {
    await apiClient.downloadFile(
      `/admin/invoices/tax-invoices/${invoiceId}/receipt`,
      filename || `receipt-INV-${invoiceId}.pdf`
    );
  }

  /**
   * Fetches receipt as blob object URL for live previewing in image / iframe
   */
  async getReceiptBlobUrl(invoiceId: string | number): Promise<{ url: string; contentType: string }> {
    const token = apiClient.getAuthToken();
    const endpoint = `/api/v1/admin/invoices/tax-invoices/${invoiceId}/receipt?_t=${Date.now()}`;

    const res = await fetch(endpoint, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!res.ok) {
      throw new Error(`Failed to load receipt file (HTTP ${res.status})`);
    }

    const contentType = res.headers.get('content-type') || 'application/octet-stream';
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    return { url, contentType };
  }
}

export const taxInvoicesApi = new TaxInvoicesApi();
