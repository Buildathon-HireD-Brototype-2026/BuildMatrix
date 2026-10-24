import { api } from '../../../services/api';
import type { MonthlyStatement, StatementDetails, StatementTrip } from '../types';

export const companyStatementsService = {
  /**
   * Fetch all monthly statements eligible for the authenticated company.
   * Endpoint: GET /api/v1/company/statements
   */
  async list(signal?: AbortSignal): Promise<MonthlyStatement[]> {
    const res = await api.get('/company/statements', { signal });
    if (res.data && Array.isArray(res.data.data)) {
      return res.data.data;
    }
    if (Array.isArray(res.data)) {
      return res.data;
    }
    throw new Error('The statements response could not be read. Please try again.');
  },

  /**
   * Fetch details for a specific statement.
   * Endpoint: GET /api/v1/company/statements/:statementId
   */
  async getById(id: string | number, signal?: AbortSignal): Promise<StatementDetails> {
    const res = await api.get(`/company/statements/${encodeURIComponent(id)}`, { signal });
    if (res.data && res.data.data) {
      return res.data.data;
    }
    return res.data;
  },

  /**
   * Fetch trips included in a statement.
   * Endpoint: GET /api/v1/company/statements/:statementId/trips
   */
  async getTrips(id: string | number, signal?: AbortSignal): Promise<StatementTrip[]> {
    const res = await api.get(`/company/statements/${encodeURIComponent(id)}/trips`, { signal });
    if (res.data && Array.isArray(res.data.data)) {
      return res.data.data;
    }
    if (Array.isArray(res.data)) {
      return res.data;
    }
    return [];
  },
};
