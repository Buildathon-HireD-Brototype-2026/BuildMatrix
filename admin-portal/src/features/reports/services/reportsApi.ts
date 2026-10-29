import { apiClient } from '../../../services/apiClient';
import { ApiResponse } from '../../../types/common';
import {
  BillingIssueReportItem,
  DriverDelayReportItem,
  CompanyPerformanceReportItem,
  DriverPayoutReportItem,
  TripReportItem,
  OrderReportItem,
  DriverWorkReportItem,
  ReportFilterParams,
} from '../types';

function extractData<T>(res: any): T[] {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  return [];
}

function cleanParams(params?: ReportFilterParams): Record<string, string | number | boolean> | undefined {
  if (!params) return undefined;
  const cleaned: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value;
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

export const reportsApi = {
  getBillingIssues: async (params?: ReportFilterParams): Promise<BillingIssueReportItem[]> => {
    const res = await apiClient.get<ApiResponse<BillingIssueReportItem[]> | BillingIssueReportItem[]>(
      '/admin/reports/billing-issues',
      cleanParams(params),
    );
    return extractData<BillingIssueReportItem>(res);
  },

  getDriverDelays: async (params?: ReportFilterParams): Promise<DriverDelayReportItem[]> => {
    const res = await apiClient.get<ApiResponse<DriverDelayReportItem[]> | DriverDelayReportItem[]>(
      '/admin/reports/driver-delays',
      cleanParams(params),
    );
    return extractData<DriverDelayReportItem>(res);
  },

  getCompanyPerformance: async (params?: ReportFilterParams): Promise<CompanyPerformanceReportItem[]> => {
    const res = await apiClient.get<ApiResponse<CompanyPerformanceReportItem[]> | CompanyPerformanceReportItem[]>(
      '/admin/reports/company-performance',
      cleanParams(params),
    );
    return extractData<CompanyPerformanceReportItem>(res);
  },

  getDriverPayouts: async (params?: ReportFilterParams): Promise<DriverPayoutReportItem[]> => {
    const res = await apiClient.get<ApiResponse<DriverPayoutReportItem[]> | DriverPayoutReportItem[]>(
      '/admin/reports/driver-payouts',
      cleanParams(params),
    );
    return extractData<DriverPayoutReportItem>(res);
  },

  getTripReport: async (params?: ReportFilterParams): Promise<TripReportItem[]> => {
    const res = await apiClient.get<ApiResponse<TripReportItem[]> | TripReportItem[]>(
      '/admin/reports/trips',
      cleanParams(params),
    );
    return extractData<TripReportItem>(res);
  },

  getOrderReport: async (params?: ReportFilterParams): Promise<OrderReportItem[]> => {
    const res = await apiClient.get<ApiResponse<OrderReportItem[]> | OrderReportItem[]>(
      '/admin/reports/orders',
      cleanParams(params),
    );
    return extractData<OrderReportItem>(res);
  },

  getDriverWork: async (params?: ReportFilterParams): Promise<DriverWorkReportItem[]> => {
    const res = await apiClient.get<ApiResponse<DriverWorkReportItem[]> | DriverWorkReportItem[]>(
      '/admin/reports/driver-work',
      cleanParams(params),
    );
    return extractData<DriverWorkReportItem>(res);
  },
};
