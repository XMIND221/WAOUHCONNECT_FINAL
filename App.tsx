import 'react-native-get-random-values';
import 'react-native-url-polyfill/auto';
import React from 'react';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { logError, logWarning } from './src/core/logger/errorLogger';
import { RootNavigator } from './src/core/navigation/RootNavigator';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
  queryCache: new QueryCache({
    onError: (error, query) => {
      logError('React Query query error', {
        module: 'react-query',
        action: 'query',
        details: {
          queryKey: query.queryKey,
          errorMessage: error instanceof Error ? error.message : String(error),
        },
      });
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      logWarning('React Query mutation error', {
        module: 'react-query',
        action: 'mutation',
        details: {
          mutationKey: mutation.options.mutationKey,
          errorMessage: error instanceof Error ? error.message : String(error),
        },
      });
    },
  }),
});

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <RootNavigator />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
