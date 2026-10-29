import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30, // 30 seconds
      gcTime: 1000 * 60 * 10, // 10 minutes cache persistence for offline navigation
      retry: 3, // Mobile resilience: retry 3 times on cellular dropouts
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // Exponential backoff
      refetchOnReconnect: true,
      refetchOnMount: true,
    },
    mutations: {
      retry: 1, // Retry transient network failures for mutations once
      retryDelay: 1000,
    },
  },
});
