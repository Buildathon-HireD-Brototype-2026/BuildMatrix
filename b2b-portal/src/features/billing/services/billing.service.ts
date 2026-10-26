import { api } from '../../../services/api';
import { MonthlyStatement, StatementDetails } from '../types';

export const billingService = {
  /**
   * Fetch all monthly statements for the authenticated company.
   * Endpoint: GET /api/v1/company/statements
   */
  async getMyStatements(): Promise<MonthlyStatement[]> {
    const res = await api.get<{ data: MonthlyStatement[] }>('/company/statements');
    return res.data?.data || [];
  },

  /**
   * Fetch itemized statement details including consolidated trips and verifications.
   * Endpoint: GET /api/v1/company/statements/:id/details
   */
  async getStatementDetails(id: number): Promise<StatementDetails> {
    const res = await api.get<{ data: StatementDetails }>(`/company/statements/${id}/details`);
    return res.data.data;
  },

  /**
   * Consolidate completed trips for a given month/year into a billing statement.
   * Endpoint: POST /api/v1/company/statements/consolidate
   */
  async consolidateMonth(month?: number, year?: number): Promise<MonthlyStatement> {
    const res = await api.post<{ data: MonthlyStatement }>('/company/statements/consolidate', {
      month,
      year,
    });
    return res.data.data;
  },
};
