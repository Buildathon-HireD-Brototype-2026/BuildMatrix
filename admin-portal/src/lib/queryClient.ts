import { QueryClient } from '@tanstack/react-query';

/**
 * Standardized TanStack Query client configuration for Admin Operations Portal.
 * - Stale Time: 30 seconds (data is considered fresh and served from cache instantly)
 * - Garbage Collection: 5 minutes (persists inactive queries in memory)
 * - Window Focus Refetch: automatically checks for newer dispatches/orders when user tabs back
 * - Network Reconnect: automatically refetches upon network restoration
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30, // 30 seconds
      gcTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      retry: 1,
    },
    mutations: {
      retry: false,
    },
  },
});
