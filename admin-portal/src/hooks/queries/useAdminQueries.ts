import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dashboardApi, AdminDashboardData } from '../../features/dashboard';
import { ordersApi } from '../../features/orders';
import { AdminOrder, OrderQueryParams, AcceptOrderPayload, RejectOrderPayload, CreateManualOrderPayload } from '../../features/orders/types';
import { tripsApi } from '../../features/trips/services/tripsApi';
import { companiesApi } from '../../features/companies/services/companiesApi';
import { Company, CompanyQueryParams } from '../../features/companies/types';
import { driverKycService } from '../../features/drivers/services/driverKyc.service';
import { Driver } from '../../features/drivers/types';
import { statementsApi } from '../../features/invoices/services/statementsApi';
import { MonthlyStatement } from '../../features/invoices/types';

export const ADMIN_QUERY_KEYS = {
  dashboard: ['admin', 'dashboard'] as const,
  orders: (params?: OrderQueryParams) => ['admin', 'orders', params] as const,
  trips: ['admin', 'trips'] as const,
  trip: (id: number | string) => ['admin', 'trip', id] as const,
  companies: (params?: CompanyQueryParams) => ['admin', 'companies', params] as const,
  company: (id: number | string) => ['admin', 'company', id] as const,
  drivers: (params?: { status?: string; search?: string }) => ['admin', 'drivers', params] as const,
  kycQueue: (page = 1, limit = 50) => ['admin', 'kycQueue', page, limit] as const,
  statements: ['admin', 'statements'] as const,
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
 */
export function useAdminOrders(params?: OrderQueryParams) {
  return useQuery<AdminOrder[]>({
    queryKey: ADMIN_QUERY_KEYS.orders(params),
    queryFn: () => ordersApi.getAll(params),
  });
}

/**
 * Hook to fetch and cache ongoing and upcoming trips.
 */
export function useAdminTrips() {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.trips,
    queryFn: () => tripsApi.getAll(),
  });
}

/**
 * Hook to fetch and cache registered company partners.
 */
export function useAdminCompanies(params?: CompanyQueryParams) {
  return useQuery<Company[]>({
    queryKey: ADMIN_QUERY_KEYS.companies(params),
    queryFn: () => companiesApi.getAll(params),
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
 * Hook to fetch driver KYC queue.
 */
export function useAdminKycQueue(page = 1, limit = 50) {
  return useQuery({
    queryKey: ADMIN_QUERY_KEYS.kycQueue(page, limit),
    queryFn: () => driverKycService.getKycQueue(page, limit),
  });
}

/**
 * Hook to fetch all monthly statements.
 */
export function useAdminStatements() {
  return useQuery<MonthlyStatement[]>({
    queryKey: ADMIN_QUERY_KEYS.statements,
    queryFn: () => statementsApi.getAllStatements(),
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.trips });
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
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
