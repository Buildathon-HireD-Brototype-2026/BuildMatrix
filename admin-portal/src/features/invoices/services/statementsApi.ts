import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import {
  MonthlyStatement,
  StatementDetails,
  VerificationDetailsResponse,
  VerifyStatementDto,
  ConsolidateStatementDto,
} from '../types';

export class StatementsApi {
  private normalizeStatement(stmt: any): MonthlyStatement {
    const totalAmount = Number(stmt?.total_amount ?? stmt?.totalAmount ?? 0);
    const totalExpenses = Number(stmt?.total_expenses ?? stmt?.totalExpenses ?? 0);
    const netAmount = Number(stmt?.net_amount ?? stmt?.netAmount ?? (totalAmount + totalExpenses));

    return {
      id: Number(stmt?.id ?? stmt?._id ?? 0),
      company_id: Number(stmt?.company_id ?? stmt?.companyId ?? 1),
      company_name: stmt?.company_name || stmt?.companyName || (stmt?.company_id ? `Company #${stmt.company_id}` : 'Corporate Partner'),
      company_email: stmt?.company_email || stmt?.companyEmail,
      month: Number(stmt?.month ?? (new Date().getMonth() + 1)),
      year: Number(stmt?.year ?? new Date().getFullYear()),
      total_trips: Number(stmt?.total_trips ?? stmt?.totalTrips ?? 0),
      total_amount: totalAmount,
      total_expenses: totalExpenses,
      net_amount: netAmount,
      status: stmt?.status || 'draft',
      created_by: stmt?.created_by ? Number(stmt.created_by) : undefined,
      creator_name: stmt?.creator_name || stmt?.creatorName,
      created_at: stmt?.created_at || new Date().toISOString(),
      updated_at: stmt?.updated_at || new Date().toISOString(),
      verification_count: Number(stmt?.verification_count ?? 0),
    };
  }

  /**
   * Fetches all monthly statements across enterprise companies.
   * Endpoint: GET /api/v1/admin/statements
   */
  async getAllStatements(): Promise<MonthlyStatement[]> {
    let raw: any;
    try {
      raw = await apiClient.get<ApiResponse<MonthlyStatement[]> | { data: MonthlyStatement[] } | MonthlyStatement[]>(
        '/admin/statements'
      );
    } catch (err) {
      // Fallback endpoint if needed
      raw = await apiClient.get<ApiResponse<MonthlyStatement[]> | { data: MonthlyStatement[] } | MonthlyStatement[]>(
        '/invoices'
      );
    }

    const list = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object' && Array.isArray(raw.data)
      ? raw.data
      : [];

    return list.map((item: any) => this.normalizeStatement(item));
  }

  /**
   * Fetches detailed statement including trip lines, driver share, platform share, and verifications.
   * Endpoint: GET /api/v1/admin/statements/:id/details
   */
  async getStatementDetails(id: number): Promise<StatementDetails> {
    let raw: any;
    try {
      raw = await apiClient.get<ApiResponse<StatementDetails> | { data: StatementDetails } | StatementDetails>(
        `/admin/statements/${id}/details`
      );
    } catch (err) {
      raw = await apiClient.get<ApiResponse<StatementDetails> | { data: StatementDetails } | StatementDetails>(
        `/invoices/${id}/details`
      );
    }

    const data = raw && typeof raw === 'object' && 'data' in raw && raw.data ? raw.data : raw;
    return {
      ...this.normalizeStatement(data),
      company_phone: data?.company_phone,
      company_address: data?.company_address,
      driver_share_percent: Number(data?.driver_share_percent ?? 30),
      platform_share_percent: Number(data?.platform_share_percent ?? 70),
      total_driver_share: Number(data?.total_driver_share ?? 0),
      total_platform_share: Number(data?.total_platform_share ?? 0),
      creator: data?.creator || null,
      verifications: Array.isArray(data?.verifications) ? data.verifications : [],
      trips: Array.isArray(data?.trips) ? data.trips : [],
    };
  }

  /**
   * ADM-306: Retrieves statement verification details, creator, and dual-admin eligibility.
   * Endpoint: GET /api/v1/admin/statements/:statementId/verification
   */
  async getVerificationDetails(statementId: number): Promise<VerificationDetailsResponse> {
    let raw: any;
    try {
      raw = await apiClient.get<ApiResponse<VerificationDetailsResponse> | { data: VerificationDetailsResponse }>(
        `/admin/statements/${statementId}/verification`
      );
    } catch (err) {
      raw = await apiClient.get<ApiResponse<VerificationDetailsResponse> | { data: VerificationDetailsResponse }>(
        `/invoices/${statementId}/verification`
      );
    }

    const data = raw && typeof raw === 'object' && 'data' in raw && raw.data ? raw.data : raw;
    return {
      ...data,
      statement: this.normalizeStatement(data?.statement),
      verifications: Array.isArray(data?.verifications) ? data.verifications : [],
    };
  }

  /**
   * ADM-306: Submits second admin verification sign-off.
   * Endpoint: POST /api/v1/admin/statements/:statementId/verify
   */
  async verifyStatement(
    statementId: number,
    dto: VerifyStatementDto
  ): Promise<{ verification: any; statement: MonthlyStatement }> {
    let raw: any;
    try {
      raw = await apiClient.post<ApiResponse<{ verification: any; statement: MonthlyStatement }> | { data: any }>(
        `/admin/statements/${statementId}/verify`,
        dto
      );
    } catch (err) {
      raw = await apiClient.post<ApiResponse<{ verification: any; statement: MonthlyStatement }> | { data: any }>(
        `/invoices/${statementId}/verify`,
        dto
      );
    }

    const data = raw && typeof raw === 'object' && 'data' in raw && raw.data ? raw.data : raw;
    return {
      verification: data?.verification,
      statement: this.normalizeStatement(data?.statement),
    };
  }

  /**
   * Consolidates completed dispatch trips into a monthly billing statement draft.
   * Endpoint: POST /api/v1/admin/statements/consolidate
   */
  async consolidateStatement(dto: ConsolidateStatementDto): Promise<MonthlyStatement> {
    let raw: any;
    try {
      raw = await apiClient.post<ApiResponse<MonthlyStatement> | { data: MonthlyStatement }>(
        '/admin/statements/consolidate',
        dto
      );
    } catch (err) {
      raw = await apiClient.post<ApiResponse<MonthlyStatement> | { data: MonthlyStatement }>(
        '/invoices/consolidate',
        dto
      );
    }

    const data = raw && typeof raw === 'object' && 'data' in raw && raw.data ? raw.data : raw;
    return this.normalizeStatement(data);
  }

  /**
   * ADM-306 & Issue #69: Publishes dual-verified statement to corporate partner portal.
   * Endpoint: POST /api/v1/admin/statements/:statementId/publish
   */
  async publishStatement(statementId: number): Promise<MonthlyStatement> {
    let raw: any;
    try {
      raw = await apiClient.post<ApiResponse<MonthlyStatement> | { data: MonthlyStatement }>(
        `/admin/statements/${statementId}/publish`
      );
    } catch (err) {
      raw = await apiClient.post<ApiResponse<MonthlyStatement> | { data: MonthlyStatement }>(
        `/invoices/${statementId}/publish`
      );
    }

    const data = raw && typeof raw === 'object' && 'data' in raw && raw.data ? raw.data : raw;
    return this.normalizeStatement(data);
  }
}

export const statementsApi = new StatementsApi();
