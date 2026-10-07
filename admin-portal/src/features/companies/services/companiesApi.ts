import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import {
  Company,
  CreateCompanyInput,
  UpdateCompanyInput,
  UpdateCompanySplitInput,
  CompanyQueryParams,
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
}

export const companiesApi = new CompaniesApi();
