import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dashboardApi, AdminDashboardData } from '../../features/dashboard';
import { ordersApi } from '../../features/orders';
import { AdminOrder, OrderQueryParams } from '../../features/orders/types';
import { tripsApi } from '../../features/trips/services/tripsApi';
import { companiesApi } from '../../features/companies/services/companiesApi';
import { Company, CompanyQueryParams } from '../../features/companies/types';

export const ADMIN_QUERY_KEYS = {
  dashboard: ['admin', 'dashboard'] as const,
  orders: (params?: OrderQueryParams) => ['admin', 'orders', params] as const,
  trips: ['admin', 'trips'] as const,
  companies: (params?: CompanyQueryParams) => ['admin', 'companies', params] as const,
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
