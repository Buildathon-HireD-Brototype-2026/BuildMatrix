import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dashboardApi, AdminDashboardData } from '../../features/dashboard';
import { AuditLogsResponse } from '../../features/dashboard/services/dashboardApi';
import { ordersApi } from '../../features/orders';
import { AdminOrder, OrderQueryParams, AcceptOrderPayload, RejectOrderPayload, CreateManualOrderPayload } from '../../features/orders/types';
import { tripsApi } from '../../features/trips/services/tripsApi';
import { AdminTrip } from '../../features/trips/types';
import { companiesApi } from '../../features/companies/services/companiesApi';
import { Company, CompanyQueryParams, CompanyDocument } from '../../features/companies/types';
import { driverKycService } from '../../features/drivers/services/driverKyc.service';
import { driversRosterApi } from '../../features/drivers/services/driversRosterApi';
import { Driver, DriverRosterItem } from '../../features/drivers/types';
import { walletApi } from '../../features/wallet/services/walletApi';
import { DriverWalletListItem, DriverWalletSummary, WalletTransaction } from '../../features/wallet/types';
import { expensesApi } from '../../features/expenses/services/expensesApi';
import { AdminExpense } from '../../features/expenses/types';
import { statementsApi } from '../../features/invoices/services/statementsApi';
import { taxInvoicesApi } from '../../features/invoices/services/taxInvoicesApi';
import { MonthlyStatement, StatementDetails, TaxInvoice, TaxInvoiceMetrics } from '../../features/invoices/types';
import { payrollApi } from '../../features/payroll/services/payrollApi';
import { PayrollRecord } from '../../features/payroll/types';
import { reportsApi } from '../../features/reports/services/reportsApi';
import { ReportTab, ReportFilterParams } from '../../features/reports/types';
import { settingsService } from '../../features/settings/services/settings.service';
import { AdminSettingsResponse, SmsGatewaySettingsResponse } from '../../features/settings/types';

export const ADMIN_QUERY_KEYS = {
  dashboard: ['admin', 'dashboard'] as const,
  orders: (params?: OrderQueryParams) => ['admin', 'orders', params] as const,
  order: (id?: string | number) => ['admin', 'order', id] as const,
  trips: ['admin', 'trips'] as const,
  trip: (id?: number | string) => ['admin', 'trip', id] as const,
  companies: (params?: CompanyQueryParams) => ['admin', 'companies', params] as const,
  company: (id?: number | string) => ['admin', 'company', id] as const,
  companyDocuments: (companyId?: number | string) => ['admin', 'companyDocuments', companyId] as const,
  drivers: (params?: { status?: string; search?: string }) => ['admin', 'drivers', params] as const,
  driverRoster: (params?: { date: string; district?: string; search?: string }) => ['admin', 'driverRoster', params] as const,
  driverWallets: (params?: { status?: string; search?: string }) => ['admin', 'driverWallets', params] as const,
  driverWallet: (driverId?: number | string) => ['admin', 'driverWallet', driverId] as const,
  driverWalletBundle: (driverId?: number | string) => ['admin', 'driverWalletBundle', driverId] as const,
  expenses: ['admin', 'expenses'] as const,
  expense: (id?: number | string) => ['admin', 'expense', id] as const,
  kycQueue: (page = 1, limit = 50) => ['admin', 'kycQueue', page, limit] as const,
  statements: ['admin', 'statements'] as const,
  statement: (id?: number | string) => ['admin', 'statement', id] as const,
  taxInvoices: (params?: { status?: string; search?: string }) => ['admin', 'taxInvoices', params] as const,
  auditLogs: (limit = 100) => ['admin', 'auditLogs', limit] as const,
  payroll: ['admin', 'payroll'] as const,
  payrollRecord: (id?: number | string) => ['admin', 'payrollRecord', id] as const,
  reports: (tab: string, params?: any) => ['admin', 'reports', tab, params] as const,
  settings: ['admin', 'settings'] as const,
  smsSettings: ['admin', 'smsSettings'] as const,
};

/**
 * Hook to fetch and cache operations telemetry and dashboard data.
 * Supports auto-polling for live dispatch telemetry.
 */
export function useAdminDashboard(options?: { refetchInterval?: number; enabled?: boolean }) {
  return useQuery<AdminDashboardData>({
    queryKey: ADMIN_QUERY_KEYS.dashboard,
    queryFn: () => dashboardApi.getDashboardData(),
    refetchInterval: options?.refetchInterval ?? 30000, // Background poll every 30s
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch and cache admin orders with automatic search & filter params.
 * Automatically polls every 20 seconds in foreground so new incoming orders appear live.
 */
export function useAdminOrders(params?: OrderQueryParams, options?: { refetchInterval?: number | false; enabled?: boolean }) {
  return useQuery<AdminOrder[]>({
    queryKey: ADMIN_QUERY_KEYS.orders(params),
    queryFn: () => ordersApi.getAll(params),
    refetchInterval: options?.refetchInterval ?? 20000,
    refetchOnWindowFocus: true,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch single order by ID.
 * Features smart conditional polling: polls every 10 seconds while the order is active/transitional.
 */
export function useAdminOrder(
  id?: string | number,
  options?: { refetchInterval?: number | false | ((query: any) => number | false); enabled?: boolean }
) {
  return useQuery<AdminOrder | null>({
    queryKey: ADMIN_QUERY_KEYS.order(id),
    queryFn: async () => {
      if (!id) return null;
      return ordersApi.getById(id);
    },
    enabled: options?.enabled ?? Boolean(id),
    refetchInterval: options?.refetchInterval ?? ((query) => {
      const data = query.state.data as AdminOrder | null | undefined;
      if (!data) return 10000;
      const status = data.status?.toLowerCase();
      if (status === 'received' || status === 'accepted' || status === 'assigned' || status === 'in_progress') {
        return 10000;
      }
      return false;
    }),
    refetchOnWindowFocus: true,
  });
}

/**
 * Hook to fetch and cache ongoing and upcoming trips.
 * Automatically polls every 20 seconds in foreground to track live trips.
 */
export function useAdminTrips(options?: { refetchInterval?: number | false; enabled?: boolean }) {
  return useQuery<AdminTrip[]>({
    queryKey: ADMIN_QUERY_KEYS.trips,
    queryFn: () => tripsApi.getAll(),
    refetchInterval: options?.refetchInterval ?? 20000,
    refetchOnWindowFocus: true,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch single trip by ID.
 * Features smart conditional polling: polls every 10 seconds while trip is active/ongoing.
 */
export function useAdminTrip(
  id?: string | number,
  options?: { refetchInterval?: number | false | ((query: any) => number | false); enabled?: boolean }
) {
  return useQuery<AdminTrip | null>({
    queryKey: ADMIN_QUERY_KEYS.trip(id),
    queryFn: async () => {
      if (!id) return null;
      return tripsApi.getById(id);
    },
    enabled: options?.enabled ?? Boolean(id),
    refetchInterval: options?.refetchInterval ?? ((query) => {
      const data = query.state.data as AdminTrip | null | undefined;
      if (!data) return 10000;
      const status = data.status?.toLowerCase();
      if (status === 'assigned' || status === 'ongoing' || status === 'in_progress') {
        return 10000;
      }
      return false;
    }),
    refetchOnWindowFocus: true,
  });
}

/**
 * Hook to fetch client companies.
 */
export function useAdminCompanies(params?: CompanyQueryParams) {
  return useQuery<Company[]>({
    queryKey: ADMIN_QUERY_KEYS.companies(params),
    queryFn: () => companiesApi.getAll(params),
  });
}

/**
 * Hook to fetch single company details by ID.
 */
export function useAdminCompany(id?: string | number) {
  return useQuery<Company | null>({
    queryKey: ADMIN_QUERY_KEYS.company(id),
    queryFn: async () => {
      if (!id) return null;
      return companiesApi.getById(id);
    },
    enabled: Boolean(id),
  });
}

/**
 * Hook to fetch all fleet drivers.
 */
export function useAdminDrivers(params?: { status?: string; search?: string }) {
  return useQuery<Driver[]>({
    queryKey: ADMIN_QUERY_KEYS.drivers(params),
    queryFn: async () => {
      const res = await driverKycService.getAllDrivers(params);
      return res?.data || [];
    },
  });
}

/**
 * Hook to fetch driver roster by date.
 */
export function useAdminRoster(params: { date: string; district?: string; search?: string }) {
  return useQuery<DriverRosterItem[]>({
    queryKey: ADMIN_QUERY_KEYS.driverRoster(params),
    queryFn: () => driversRosterApi.getRoster(params),
  });
}

/**
 * Hook to fetch fleet driver wallets list.
 */
export function useAdminDriverWallets(params?: { status?: string; search?: string }) {
  return useQuery<DriverWalletListItem[]>({
    queryKey: ADMIN_QUERY_KEYS.driverWallets(params),
    queryFn: () => walletApi.getDriverWalletsList(params),
  });
}

/**
 * Hook to fetch operational expenses.
 */
export function useAdminExpenses() {
  return useQuery<AdminExpense[]>({
    queryKey: ADMIN_QUERY_KEYS.expenses,
    queryFn: () => expensesApi.getAll(),
  });
}

/**
 * Hook to fetch single expense by ID.
 */
export function useAdminExpense(id?: string | number) {
  return useQuery<AdminExpense | null>({
    queryKey: ADMIN_QUERY_KEYS.expense(id),
    queryFn: async () => {
      if (!id) return null;
      return expensesApi.getById(id);
    },
    enabled: Boolean(id),
  });
}

/**
 * Hook to fetch tax invoices and metrics.
 */
export function useAdminTaxInvoices(params?: { status?: string; search?: string }) {
  return useQuery<{ invoices: TaxInvoice[]; metrics: TaxInvoiceMetrics }>({
    queryKey: ADMIN_QUERY_KEYS.taxInvoices(params),
    queryFn: () => taxInvoicesApi.getAllTaxInvoices(params),
  });
}

/**
 * Hook to fetch driver KYC queue.
 */
export function useAdminKycQueue(page = 1, limit = 50) {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.kycQueue(page, limit),
    queryFn: () => driverKycService.getKycQueue(page, limit),
  });
}

/**
 * Hook to fetch monthly billing statements.
 */
export function useAdminStatements() {
  return useQuery<MonthlyStatement[]>({
    queryKey: ADMIN_QUERY_KEYS.statements,
    queryFn: () => statementsApi.getAllStatements(),
  });
}

/**
 * Hook to fetch single statement details.
 */
export function useAdminStatementDetails(id?: string | number) {
  return useQuery<StatementDetails | null>({
    queryKey: ADMIN_QUERY_KEYS.statement(id),
    queryFn: async () => {
      if (!id) return null;
      return statementsApi.getStatementDetails(Number(id));
    },
    enabled: Boolean(id),
  });
}

/**
 * Hook to fetch audit logs with auto-polling.
 */
export function useAdminAuditLogs(limit = 100, options?: { refetchInterval?: number; enabled?: boolean }) {
  return useQuery<AuditLogsResponse>({
    queryKey: ADMIN_QUERY_KEYS.auditLogs(limit),
    queryFn: () => dashboardApi.getAuditLogs(limit),
    refetchInterval: options?.refetchInterval ?? 30000,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch all payroll records.
 */
export function useAdminPayroll() {
  return useQuery<PayrollRecord[]>({
    queryKey: ADMIN_QUERY_KEYS.payroll,
    queryFn: () => payrollApi.getAll(),
  });
}

/**
 * Hook to fetch single payroll record by ID.
 */
export function useAdminPayrollRecord(id?: string | number) {
  return useQuery<PayrollRecord | null>({
    queryKey: ADMIN_QUERY_KEYS.payrollRecord(id),
    queryFn: async () => {
      if (!id) return null;
      return payrollApi.getById(id);
    },
    enabled: Boolean(id),
  });
}

/**
 * Hook to fetch operational reports by tab and filters.
 */
export function useAdminReports(tab: ReportTab, params?: ReportFilterParams) {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.reports(tab, params),
    queryFn: async () => {
      switch (tab) {
        case 'billing-issues':
          return reportsApi.getBillingIssues(params);
        case 'driver-delays':
          return reportsApi.getDriverDelays(params);
        case 'company-performance':
          return reportsApi.getCompanyPerformance(params);
        case 'driver-payouts':
          return reportsApi.getDriverPayouts(params);
        case 'trips':
          return reportsApi.getTripReport(params);
        case 'orders':
          return reportsApi.getOrderReport(params);
        case 'driver-work':
          return reportsApi.getDriverWork(params);
        default:
          return [];
      }
    },
  });
}

/**
 * Hook to fetch platform settings.
 */
export function useAdminSettings() {
  return useQuery<AdminSettingsResponse>({
    queryKey: ADMIN_QUERY_KEYS.settings,
    queryFn: () => settingsService.getSettings(),
  });
}

/**
 * Hook to fetch SMS gateway settings.
 */
export function useAdminSmsSettings() {
  return useQuery<SmsGatewaySettingsResponse>({
    queryKey: ADMIN_QUERY_KEYS.smsSettings,
    queryFn: () => settingsService.getSmsGatewaySettings(),
  });
}

/**
 * Hook to fetch compliance documents for a company.
 */
export function useAdminCompanyDocuments(companyId?: number | string) {
  return useQuery<CompanyDocument[]>({
    queryKey: ADMIN_QUERY_KEYS.companyDocuments(companyId),
    queryFn: async () => {
      if (!companyId) return [];
      return companiesApi.getDocuments(Number(companyId));
    },
    enabled: Boolean(companyId),
  });
}

/**
 * Hook to fetch driver wallet summary and transaction ledger.
 */
export function useAdminDriverWalletBundle(driverId?: number | string) {
  return useQuery<{ wallet: DriverWalletSummary; transactions: WalletTransaction[] }>({
    queryKey: ADMIN_QUERY_KEYS.driverWalletBundle(driverId),
    queryFn: async () => {
      if (!driverId) throw new Error('No driver ID provided');
      const [wallet, transactions] = await Promise.all([
        walletApi.getDriverWallet(driverId),
        walletApi.getDriverTransactions(driverId),
      ]);
      return { wallet, transactions };
    },
    enabled: Boolean(driverId),
  });
}

/**
 * Mutation hook for 1-click admin expense reimbursement.
 */
export function useReimburseExpenseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) => expensesApi.reimburse(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.expenses });
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.expense(id) });
      queryClient.invalidateQueries({ queryKey: ['admin', 'driverWallets'] });
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.dashboard });
    },
  });
}

/**
 * Mutation hook for assigning a driver to a trip, with automatic cache invalidation.
 */
export function useAssignTripDriverMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tripId, driverId, notes }: { tripId: number; driverId: number; notes?: string }) =>
      tripsApi.assignDriver(tripId, driverId, notes),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.trips });
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.trip(variables.tripId) });
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.dashboard });
    },
  });
}

/**
 * Mutation hook for accepting an order.
 */
export function useAcceptOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, payload }: { orderId: number; payload: AcceptOrderPayload }) =>
      ordersApi.accept(orderId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.order(variables.orderId) });
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.trips });
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.dashboard });
    },
  });
}

/**
 * Mutation hook for rejecting an order.
 */
export function useRejectOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, payload }: { orderId: number; payload: RejectOrderPayload }) =>
      ordersApi.reject(orderId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.order(variables.orderId) });
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.dashboard });
    },
  });
}

/**
 * Mutation hook for manual order creation by admin.
 */
export function useCreateManualOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateManualOrderPayload) => ordersApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.dashboard });
    },
  });
}
