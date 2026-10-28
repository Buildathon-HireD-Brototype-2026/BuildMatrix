import { api } from '../../../services/api';
import type { CompanyDocument, CompanyProfile } from '../types';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export const companyDocumentsService = {
  /**
   * Fetches all compliance documents for the authenticated company.
   */
  async getDocuments(companyId?: number | null, signal?: AbortSignal): Promise<CompanyDocument[]> {
    try {
      const { data } = await api.get<ApiResponse<CompanyDocument[]>>('/company/documents', { signal });
      return data?.data || [];
    } catch (err: any) {
      if (companyId && err?.response?.status === 404) {
        const { data } = await api.get<ApiResponse<CompanyDocument[]>>(`/companies/${companyId}/documents`, { signal });
        return data?.data || [];
      }
      throw err;
    }
  },

  /**
   * Uploads a new compliance document (PDF, JPG, PNG up to 10MB).
   */
  async uploadDocument(
    file: File,
    documentType: string,
    expiryDate?: string,
    notes?: string,
    companyId?: number | null,
  ): Promise<CompanyDocument> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('document_type', documentType);
    if (expiryDate) formData.append('expiry_date', expiryDate);
    if (notes) formData.append('notes', notes);

    const headers = { 'Content-Type': 'multipart/form-data' };

    try {
      const { data } = await api.post<ApiResponse<CompanyDocument>>('/company/documents', formData, { headers });
      return data.data;
    } catch (err: any) {
      if (companyId && err?.response?.status === 404) {
        const { data } = await api.post<ApiResponse<CompanyDocument>>(`/companies/${companyId}/documents`, formData, { headers });
        return data.data;
      }
      throw err;
    }
  },

  /**
   * Deletes a pending/rejected compliance document.
   */
  async deleteDocument(documentId: number, companyId?: number | null): Promise<void> {
    try {
      await api.delete(`/company/documents/${documentId}`);
    } catch (err: any) {
      if (companyId && err?.response?.status === 404) {
        await api.delete(`/companies/${companyId}/documents/${documentId}`);
        return;
      }
      throw err;
    }
  },

  /**
   * Downloads a compliance document securely as a file blob.
   */
  async downloadDocument(documentId: number, filename = 'document.pdf', companyId?: number | null): Promise<void> {
    let response;
    try {
      response = await api.get(`/company/documents/${documentId}/download`, { responseType: 'blob' });
    } catch (err: any) {
      if (companyId && err?.response?.status === 404) {
        response = await api.get(`/companies/${companyId}/documents/${documentId}/download`, { responseType: 'blob' });
      } else {
        throw err;
      }
    }

    const contentType = typeof response.headers['content-type'] === 'string'
      ? response.headers['content-type']
      : 'application/octet-stream';

    const blob = new Blob([response.data], {
      type: contentType,
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  /**
   * Submits company compliance documents for verification review.
   */
  async submitForReview(companyId?: number | null): Promise<CompanyProfile> {
    try {
      const { data } = await api.post<ApiResponse<CompanyProfile>>('/company/submit-review');
      return data.data;
    } catch (err: any) {
      if (companyId && err?.response?.status === 404) {
        const { data } = await api.post<ApiResponse<CompanyProfile>>(`/companies/${companyId}/submit-review`);
        return data.data;
      }
      throw err;
    }
  },
};
