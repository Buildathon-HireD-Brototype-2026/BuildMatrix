import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30, // 30 seconds fresh cache
      gcTime: 1000 * 60 * 5, // Garbage collect unused cache after 5 minutes
      refetchOnWindowFocus: true, // Refetch when returning to tab
      refetchOnReconnect: true, // Refetch after connection drop recovery
      retry: 1,
    },
    mutations: {
      retry: 0,
    },
  },
});
