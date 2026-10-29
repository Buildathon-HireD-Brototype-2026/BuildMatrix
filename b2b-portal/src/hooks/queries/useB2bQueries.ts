import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { companyDashboardApi, CompanyDashboardData } from '../../features/dashboard/services/companyDashboardApi';
import { companyOrdersService } from '../../features/orders/services/companyOrders.service';
import { companyTripsService } from '../../features/trips/services/companyTrips.service';
import { companyInvoicesService } from '../../features/billing/services/companyInvoices.service';
import { companyStatementsService } from '../../features/billing/services/companyStatements.service';
import { companyProfileService, canAccessCompanyProfile } from '../../features/profile/services/companyProfile.service';
import type { CompanyUser } from '../../features/auth/types';
import type { CompanyOrder, CompanyOrderList, OrderValues } from '../../features/orders/types';
import type { CompanyTrip } from '../../features/trips/types';
import type { CompanyInvoice, CompanyInvoiceDetails, MonthlyStatement, StatementDetails } from '../../features/billing/types';
import type { CompanyProfile, ProfileValues } from '../../features/profile/types';
import type { RouteEstimate } from '../../features/orders/services/routeEstimate.service';

export const B2B_QUERY_KEYS = {
  dashboard: ['b2b', 'dashboard'] as const,
  profile: (userId?: number | string) => ['b2b', 'profile', userId] as const,
  orders: (params?: Record<string, any>) => ['b2b', 'orders', params] as const,
  order: (id: string | number) => ['b2b', 'order', id] as const,
  trips: ['b2b', 'trips'] as const,
  trip: (id: string | number) => ['b2b', 'trip', id] as const,
  invoices: ['b2b', 'invoices'] as const,
  invoice: (id: string | number) => ['b2b', 'invoice', id] as const,
  statements: ['b2b', 'statements'] as const,
  statement: (id: string | number) => ['b2b', 'statement', id] as const,
};

/**
 * Hook to fetch and cache company telemetry, KPIs, and recent orders.
 * Automatically polls in background every 30 seconds for live updates.
 */
export function useCompanyDashboard(options?: { refetchInterval?: number; enabled?: boolean }) {
  return useQuery<CompanyDashboardData>({
    queryKey: B2B_QUERY_KEYS.dashboard,
    queryFn: ({ signal }) => companyDashboardApi.getDashboardData(signal),
    refetchInterval: options?.refetchInterval ?? 30000,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch authenticated company's profile.
 */
export function useCompanyProfile(user?: CompanyUser | null) {
  const isAccessible = canAccessCompanyProfile(user);
  return useQuery<CompanyProfile | null>({
    queryKey: B2B_QUERY_KEYS.profile(user?.id),
    queryFn: ({ signal }) => (isAccessible && user ? companyProfileService.get(user, signal) : null),
    enabled: isAccessible,
  });
}

/**
 * Hook to fetch company orders with pagination and filtering.
 */
export function useCompanyOrders(params?: {
  page?: number;
  limit?: number;
  status?: string;
  from_date?: string;
  to_date?: string;
}) {
  return useQuery<CompanyOrderList>({
    queryKey: B2B_QUERY_KEYS.orders(params),
    queryFn: ({ signal }) => companyOrdersService.list(params, signal),
  });
}

/**
 * Hook to fetch single company order by ID.
 */
export function useCompanyOrder(orderId: number | string) {
  return useQuery<CompanyOrder>({
    queryKey: B2B_QUERY_KEYS.order(orderId),
    queryFn: ({ signal }) => companyOrdersService.getById(orderId, signal),
    enabled: Boolean(orderId),
  });
}

/**
 * Hook to fetch company trips.
 */
export function useCompanyTrips() {
  return useQuery<CompanyTrip[]>({
    queryKey: B2B_QUERY_KEYS.trips,
    queryFn: ({ signal }) => companyTripsService.list(signal),
  });
}

/**
 * Hook to fetch single company trip by ID.
 */
export function useCompanyTrip(tripId: number | string) {
  return useQuery<CompanyTrip>({
    queryKey: B2B_QUERY_KEYS.trip(tripId),
    queryFn: ({ signal }) => companyTripsService.getById(tripId, signal),
    enabled: Boolean(tripId),
  });
}

/**
 * Hook to fetch company invoices.
 */
export function useCompanyInvoices() {
  return useQuery<CompanyInvoice[]>({
    queryKey: B2B_QUERY_KEYS.invoices,
    queryFn: ({ signal }) => companyInvoicesService.list(signal),
  });
}

/**
 * Hook to fetch single company invoice details.
 */
export function useCompanyInvoice(id: string | number) {
  return useQuery<CompanyInvoiceDetails>({
    queryKey: B2B_QUERY_KEYS.invoice(id),
    queryFn: ({ signal }) => companyInvoicesService.getById(id, signal),
    enabled: Boolean(id),
  });
}

/**
 * Hook to fetch monthly billing statements.
 */
export function useCompanyStatements() {
  return useQuery<MonthlyStatement[]>({
    queryKey: B2B_QUERY_KEYS.statements,
    queryFn: ({ signal }) => companyStatementsService.list(signal),
  });
}

/**
 * Hook to fetch single statement details.
 */
export function useCompanyStatementDetails(id: string | number) {
  return useQuery<StatementDetails>({
    queryKey: B2B_QUERY_KEYS.statement(id),
    queryFn: ({ signal }) => companyStatementsService.getById(id, signal),
    enabled: Boolean(id),
  });
}

/**
 * Mutation hook for creating an order with automatic cache invalidation.
 */
export function useCreateOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ values, estimate }: { values: OrderValues; estimate?: RouteEstimate | null }) =>
      companyOrdersService.create(values, estimate),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['b2b', 'orders'] });
      queryClient.invalidateQueries({ queryKey: B2B_QUERY_KEYS.dashboard });
    },
  });
}

/**
 * Mutation hook for updating company profile.
 */
export function useUpdateCompanyProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ user, values, current }: { user: CompanyUser; values: ProfileValues; current: CompanyProfile }) =>
      companyProfileService.update(user, values, current),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: B2B_QUERY_KEYS.profile(variables.user.id) });
      queryClient.invalidateQueries({ queryKey: B2B_QUERY_KEYS.dashboard });
    },
  });
}

/**
 * Mutation hook for submitting invoice payment proof with automatic cache invalidation.
 */
export function useSubmitPaymentProofMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ invoiceId, formData }: { invoiceId: string | number; formData: FormData }) =>
      companyInvoicesService.submitPaymentProof(invoiceId, formData),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: B2B_QUERY_KEYS.invoices });
      queryClient.invalidateQueries({ queryKey: B2B_QUERY_KEYS.invoice(variables.invoiceId) });
      queryClient.invalidateQueries({ queryKey: B2B_QUERY_KEYS.dashboard });
    },
  });
}
