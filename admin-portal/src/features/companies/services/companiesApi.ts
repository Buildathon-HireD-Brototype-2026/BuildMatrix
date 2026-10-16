import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import {
  Company,
  CreateCompanyInput,
  UpdateCompanyInput,
  UpdateCompanySplitInput,
  CompanyQueryParams,
  CompanyDocument,
  UploadCompanyDocumentPayload,
  UpdateCompanyDocumentStatusPayload,
} from '../types';

export class CompaniesApi {
  /**
   * Fetch list of companies with optional status and search filters
   * Endpoint: GET /api/v1/admin/companies
   */
  async getAll(params?: CompanyQueryParams): Promise<Company[]> {
    const queryParams: Record<string, string | number | boolean | undefined> = {};
    if (params?.status && params.status !== 'all') {
      queryParams.status = params.status;
    }
    if (params?.search && params.search.trim() !== '') {
      queryParams.search = params.search.trim();
    }

    const res = await apiClient.get<ApiResponse<Company[]> | Company[]>('/admin/companies', queryParams);
    if ('data' in res && Array.isArray(res.data)) {
      return res.data;
    }
    if (Array.isArray(res)) {
      return res;
    }
    return [];
  }

  /**
   * Get single company details by ID
   * Endpoint: GET /api/v1/admin/companies/:id
   */
  async getById(id: number | string): Promise<Company> {
    const res = await apiClient.get<ApiResponse<Company> | Company>(`/admin/companies/${id}`);
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as Company;
  }

  /**
   * Create a new enterprise freight client / company
   * Endpoint: POST /api/v1/admin/companies
   */
  async create(payload: CreateCompanyInput): Promise<Company> {
    const res = await apiClient.post<ApiResponse<Company> | Company>('/admin/companies', payload);
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as Company;
  }

  /**
   * Update existing company details
   * Endpoint: PATCH /api/v1/admin/companies/:id
   */
  async update(id: number | string, payload: UpdateCompanyInput): Promise<Company> {
    const res = await apiClient.patch<ApiResponse<Company> | Company>(`/admin/companies/${id}`, payload);
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as Company;
  }

  /**
   * Soft-delete / deactivate company (sets status='inactive')
   * Endpoint: DELETE /api/v1/admin/companies/:id
   */
  async deactivate(id: number | string): Promise<Company> {
    const res = await apiClient.delete<ApiResponse<Company> | Company>(`/admin/companies/${id}`);
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as Company;
  }

  /**
   * Update commission split
   * Endpoint: PATCH /api/v1/admin/companies/:id/split
   */
  async updateSplit(id: number | string, payload: UpdateCompanySplitInput): Promise<Company> {
    const res = await apiClient.patch<ApiResponse<Company> | Company>(`/admin/companies/${id}/split`, payload);
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as Company;
  }

  /**
   * List all uploaded compliance documents for a company (ADM-011)
   * Endpoint: GET /api/v1/admin/companies/:id/documents
   */
  async getDocuments(companyId: number | string): Promise<CompanyDocument[]> {
    const res = await apiClient.get<ApiResponse<CompanyDocument[]> | CompanyDocument[]>(
      `/admin/companies/${companyId}/documents`
    );
    if ('data' in res && Array.isArray(res.data)) {
      return res.data;
    }
    if (Array.isArray(res)) {
      return res;
    }
    return [];
  }

  /**
   * Upload a company compliance document (ADM-012)
   * Endpoint: POST /api/v1/admin/companies/:id/documents
   */
  async uploadDocument(
    companyId: number | string,
    payload: UploadCompanyDocumentPayload
  ): Promise<CompanyDocument> {
    const formData = new FormData();
    formData.append('file', payload.file);
    formData.append('document_type', payload.document_type);
    if (payload.expiry_date) {
      formData.append('expiry_date', payload.expiry_date);
    }
    if (payload.notes) {
      formData.append('notes', payload.notes);
    }

    const res = await apiClient.post<ApiResponse<CompanyDocument> | CompanyDocument>(
      `/admin/companies/${companyId}/documents`,
      formData
    );
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as CompanyDocument;
  }

  /**
   * Update verification status of a company document (ADM-012)
   * Endpoint: PATCH /api/v1/admin/companies/:id/documents/:documentId/status
   */
  async updateDocumentStatus(
    companyId: number | string,
    documentId: number | string,
    payload: UpdateCompanyDocumentStatusPayload
  ): Promise<CompanyDocument> {
    const res = await apiClient.patch<ApiResponse<CompanyDocument> | CompanyDocument>(
      `/admin/companies/${companyId}/documents/${documentId}/status`,
      payload
    );
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as CompanyDocument;
  }

  /**
   * Delete a company document permanently (ADM-012)
   * Endpoint: DELETE /api/v1/admin/companies/:id/documents/:documentId
   */
  async deleteDocument(companyId: number | string, documentId: number | string): Promise<void> {
    await apiClient.delete<ApiResponse<null> | void>(
      `/admin/companies/${companyId}/documents/${documentId}`
    );
  }

  /**
   * Get direct download endpoint URL for a document
   * Endpoint: /api/v1/admin/companies/:id/documents/:documentId/download
   */
  getDownloadUrl(companyId: number | string, documentId: number | string): string {
    const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    const normalizedBase = baseUrl.replace(/\/+$/, '');
    return `${normalizedBase}/admin/companies/${companyId}/documents/${documentId}/download`;
  }

  /**
   * Trigger authenticated download of a company document
   */
  async downloadDocument(
    companyId: number | string,
    documentId: number | string,
    filename?: string
  ): Promise<void> {
    await apiClient.downloadFile(
      `/admin/companies/${companyId}/documents/${documentId}/download`,
      filename || `company-${companyId}-doc-${documentId}`
    );
  }

  /**
   * Admin verifies company compliance status
   * Endpoint: POST /api/v1/admin/companies/:id/verify
   */
  async verify(id: number | string): Promise<Company> {
    const res = await apiClient.post<ApiResponse<Company> | Company>(`/admin/companies/${id}/verify`);
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as Company;
  }

  /**
   * Admin blocks / suspends company account
   * Endpoint: POST /api/v1/admin/companies/:id/block
   */
  async block(id: number | string): Promise<Company> {
    const res = await apiClient.post<ApiResponse<Company> | Company>(`/admin/companies/${id}/block`);
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as Company;
  }

  /**
   * Admin allows / activates company account
   * Endpoint: POST /api/v1/admin/companies/:id/allow
   */
  async allow(id: number | string): Promise<Company> {
    const res = await apiClient.post<ApiResponse<Company> | Company>(`/admin/companies/${id}/allow`);
    if ('data' in res && res.data) {
      return res.data;
    }
    return res as Company;
  }
}

export const companiesApi = new CompaniesApi();

