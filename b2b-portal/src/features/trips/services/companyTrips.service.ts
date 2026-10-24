import { api } from '../../../services/api';
import type { CompanyTrip, TripReportResponse } from '../types';

export const companyTripsService = {
  /**
   * Fetch all trips belonging to the authenticated company.
   * Endpoint: GET /api/v1/company/trips (or /api/v1/trips with company JWT)
   */
  async list(signal?: AbortSignal): Promise<CompanyTrip[]> {
    const res = await api.get('/company/trips', { signal });
    if (res.data && Array.isArray(res.data.data)) {
      return res.data.data;
    }
    if (Array.isArray(res.data)) {
      return res.data;
    }
    throw new Error('The trips response could not be read. Please try again.');
  },

  /**
   * Fetch a single trip by reference code or ID.
   * Endpoint: GET /api/v1/company/trips/:id
   */
  async getById(id: string | number, signal?: AbortSignal): Promise<CompanyTrip> {
    const res = await api.get(`/company/trips/${encodeURIComponent(id)}`, { signal });
    if (res.data && res.data.data) {
      return res.data.data;
    }
    return res.data;
  },

  /**
   * Fetch trip report when available after closure.
   * Endpoint: GET /api/v1/company/trips/:id/report
   */
  async getReport(id: string | number, signal?: AbortSignal): Promise<TripReportResponse> {
    const res = await api.get(`/company/trips/${encodeURIComponent(id)}/report`, { signal });
    if (res.data && res.data.data) {
      return res.data.data;
    }
    return res.data;
  },
};
