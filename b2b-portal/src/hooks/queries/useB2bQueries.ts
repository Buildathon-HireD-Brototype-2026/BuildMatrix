import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { companyDashboardApi, CompanyDashboardData } from '../../features/dashboard/services/companyDashboardApi';
import { companyOrdersService } from '../../features/orders/services/companyOrders.service';
import { companyTripsService } from '../../features/trips/services/companyTrips.service';
import { companyInvoicesService } from '../../features/billing/services/companyInvoices.service';
import { companyStatementsService } from '../../features/billing/services/companyStatements.service';
import { companyProfileService, canAccessCompanyProfile } from '../../features/profile/services/companyProfile.service';
import { companyDocumentsService } from '../../features/profile/services/companyDocuments.service';
import type { CompanyUser } from '../../features/auth/types';
import type { CompanyOrder, CompanyOrderList, OrderValues } from '../../features/orders/types';
import type { CompanyTrip } from '../../features/trips/types';
import type { CompanyInvoice, CompanyInvoiceDetails, MonthlyStatement, StatementDetails } from '../../features/billing/types';
import type { CompanyProfile, ProfileValues, CompanyDocument } from '../../features/profile/types';
import type { RouteEstimate } from '../../features/orders/services/routeEstimate.service';

export const B2B_QUERY_KEYS = {
  dashboard: ['b2b', 'dashboard'] as const,
  profile: (userId?: number | string) => ['b2b', 'profile', userId] as const,
  documents: (companyId?: number | null) => ['b2b', 'documents', companyId] as const,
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
 * Hook to fetch company compliance documents.
 */
export function useCompanyDocuments(companyId?: number | null, enabled = true) {
  return useQuery<CompanyDocument[]>({
    queryKey: B2B_QUERY_KEYS.documents(companyId),
    queryFn: ({ signal }) => companyDocumentsService.getDocuments(companyId, signal),
    enabled,
  });
}

/**
 * Hook to fetch company orders with pagination and filtering.
 * Automatically polls every 20 seconds in foreground to keep order statuses up to date.
 */
export function useCompanyOrders(
  params?: {
    page?: number;
    limit?: number;
    status?: string;
    from_date?: string;
    to_date?: string;
  },
  options?: { refetchInterval?: number | false; enabled?: boolean }
) {
  return useQuery<CompanyOrderList>({
    queryKey: B2B_QUERY_KEYS.orders(params),
    queryFn: ({ signal }) => companyOrdersService.list(params, signal),
    refetchInterval: options?.refetchInterval ?? 20000,
    refetchOnWindowFocus: true,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch single company order by ID.
 * Features smart conditional polling: polls every 10 seconds while the order
 * is in an active/transitional state ('received', 'accepted', 'assigned', 'in_progress'),
 * and automatically pauses polling when in terminal states ('completed', 'cancelled', 'rejected').
 */
export function useCompanyOrder(
  orderId: number | string,
  options?: { refetchInterval?: number | false | ((query: any) => number | false); enabled?: boolean }
) {
  return useQuery<CompanyOrder>({
    queryKey: B2B_QUERY_KEYS.order(orderId),
    queryFn: ({ signal }) => companyOrdersService.getById(orderId, signal),
    enabled: options?.enabled ?? Boolean(orderId),
    refetchInterval: options?.refetchInterval ?? ((query) => {
      const data = query.state.data as CompanyOrder | undefined;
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
 * Hook to fetch company trips.
 * Automatically polls every 20 seconds in foreground to track live trips.
 */
export function useCompanyTrips(options?: { refetchInterval?: number | false; enabled?: boolean }) {
  return useQuery<CompanyTrip[]>({
    queryKey: B2B_QUERY_KEYS.trips,
    queryFn: ({ signal }) => companyTripsService.list(signal),
    refetchInterval: options?.refetchInterval ?? 20000,
    refetchOnWindowFocus: true,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to fetch single company trip by ID.
 * Features smart conditional polling: polls every 10 seconds while the trip is ongoing/active.
 */
export function useCompanyTrip(
  tripId: number | string,
  options?: { refetchInterval?: number | false | ((query: any) => number | false); enabled?: boolean }
) {
  return useQuery<CompanyTrip>({
    queryKey: B2B_QUERY_KEYS.trip(tripId),
    queryFn: ({ signal }) => companyTripsService.getById(tripId, signal),
    enabled: options?.enabled ?? Boolean(tripId),
    refetchInterval: options?.refetchInterval ?? ((query) => {
      const data = query.state.data as CompanyTrip | undefined;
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
 * Mutation hook for editing an existing order with automatic cache invalidation.
 */
export function useUpdateOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, values, estimate }: { orderId: number | string; values: OrderValues; estimate?: RouteEstimate | null }) =>
      companyOrdersService.update(orderId, values, estimate),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['b2b', 'orders'] });
      queryClient.invalidateQueries({ queryKey: B2B_QUERY_KEYS.order(variables.orderId) });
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
 * Mutation hook for uploading a company compliance document.
 */
export function useUploadCompanyDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      file,
      documentType,
      expiryDate,
      notes,
      companyId,
    }: {
      file: File;
      documentType: string;
      expiryDate?: string;
      notes?: string;
      companyId?: number | null;
    }) => companyDocumentsService.uploadDocument(file, documentType, expiryDate, notes, companyId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['b2b', 'documents'] });
      queryClient.invalidateQueries({ queryKey: B2B_QUERY_KEYS.documents(variables.companyId) });
    },
  });
}

/**
 * Mutation hook for deleting a company compliance document.
 */
export function useDeleteCompanyDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ documentId, companyId }: { documentId: number; companyId?: number | null }) =>
      companyDocumentsService.deleteDocument(documentId, companyId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['b2b', 'documents'] });
      queryClient.invalidateQueries({ queryKey: B2B_QUERY_KEYS.documents(variables.companyId) });
    },
  });
}

/**
 * Mutation hook for submitting company compliance documents for verification review.
 */
export function useSubmitCompanyReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (companyId?: number | null) => companyDocumentsService.submitForReview(companyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['b2b', 'documents'] });
      queryClient.invalidateQueries({ queryKey: ['b2b', 'profile'] });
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
