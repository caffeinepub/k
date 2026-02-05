import { useQuery, useMutation, useQueryClient, UseQueryResult } from '@tanstack/react-query';
import { useActor } from './useActor';
import type { CoinInfo } from '@/backend';

// Progressive exponential backoff: 1s, 2s, 4s, 8s, 16s, 32s, 64s, 128s, 256s, 512s (10 retries)
const RETRY_DELAYS = [1000, 2000, 4000, 8000, 16000, 32000, 64000, 128000, 256000, 512000];

/**
 * Check if an error is temporary (canister restart, network issues)
 * Returns true if the error should be retried
 */
export function isTemporaryError(error: unknown): boolean {
  const errorMessage = error instanceof Error ? error.message : String(error);
  
  // Check for canister stopped errors (IC0508, rejection code 5)
  if (errorMessage.includes('IC0508') || 
      errorMessage.includes('canister is stopped') ||
      errorMessage.includes('rejection code 5')) {
    return true;
  }

  // Check for network errors
  if (errorMessage.includes('network') || 
      errorMessage.includes('timeout') ||
      errorMessage.includes('fetch')) {
    return true;
  }

  // Check for empty/null responses (temporary data unavailability)
  if (errorMessage.includes('null') || errorMessage.includes('empty')) {
    return true;
  }

  return false;
}

/**
 * Custom retry logic with progressive exponential backoff
 * Handles canister restart scenarios (rejection code 5) and network issues
 */
function customRetry(failureCount: number, error: unknown): boolean {
  // Max 10 retries
  if (failureCount >= 10) {
    return false;
  }

  return isTemporaryError(error);
}

/**
 * Get retry delay based on attempt number
 */
function getRetryDelay(attemptIndex: number): number {
  return RETRY_DELAYS[Math.min(attemptIndex, RETRY_DELAYS.length - 1)];
}

/**
 * Hook to fetch all stored currencies with their complete K-line data
 * Uses progressive exponential backoff for retries
 * Keeps previous data during refetches to prevent UI flicker
 */
export function useGetAllStoredData(): UseQueryResult<Array<[string, Array<[bigint, bigint]>]>, Error> {
  const { actor, isFetching } = useActor();

  return useQuery<Array<[string, Array<[bigint, bigint]>]>, Error>({
    queryKey: ['allStoredData'],
    queryFn: async () => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      const data = await actor.getStoredCurrencies();
      return data;
    },
    enabled: !!actor && !isFetching,
    retry: customRetry,
    retryDelay: getRetryDelay,
    refetchOnMount: true,
    staleTime: 5 * 60 * 1000, // 5 minutes
    placeholderData: (previousData) => previousData, // Keep previous data during refetch
  });
}

/**
 * Hook to fetch data for a specific currency
 * Uses progressive exponential backoff for retries
 */
export function useGetCurrencyData(currency: string): UseQueryResult<Array<[bigint, bigint]>, Error> {
  const { actor, isFetching } = useActor();

  return useQuery<Array<[bigint, bigint]>, Error>({
    queryKey: ['currencyData', currency],
    queryFn: async () => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      const data = await actor.getCurrencyData(currency);
      return data;
    },
    enabled: !!actor && !isFetching && !!currency,
    retry: customRetry,
    retryDelay: getRetryDelay,
    staleTime: 5 * 60 * 1000,
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Hook to fetch all price entries for a specific currency
 * This is a new backend function that returns the same data as getCurrencyData
 * Uses progressive exponential backoff for retries
 */
export function useGetCurrencyAllPrices(currency: string): UseQueryResult<Array<[bigint, bigint]>, Error> {
  const { actor, isFetching } = useActor();

  return useQuery<Array<[bigint, bigint]>, Error>({
    queryKey: ['currencyAllPrices', currency],
    queryFn: async () => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      const data = await actor.getCurrencyAllPrices(currency);
      return data;
    },
    enabled: !!actor && !isFetching && !!currency,
    retry: customRetry,
    retryDelay: getRetryDelay,
    staleTime: 5 * 60 * 1000,
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Hook to fetch K-line data for a specific currency within a date range
 * Uses progressive exponential backoff for retries
 */
export function useGetKLineData(
  currency: string,
  startDate: bigint,
  endDate: bigint
): UseQueryResult<Array<[bigint, bigint]>, Error> {
  const { actor, isFetching } = useActor();

  return useQuery<Array<[bigint, bigint]>, Error>({
    queryKey: ['kLineData', currency, startDate.toString(), endDate.toString()],
    queryFn: async () => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      const data = await actor.getKLineData(currency, startDate, endDate);
      return data;
    },
    enabled: !!actor && !isFetching && !!currency,
    retry: customRetry,
    retryDelay: getRetryDelay,
    staleTime: 5 * 60 * 1000,
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Hook to fetch stored currencies summary (currency name and data count)
 * Returns simplified summary without full K-line data
 */
export function useStoredCurrencies(): UseQueryResult<Array<[string, bigint]>, Error> {
  const { actor, isFetching } = useActor();

  return useQuery<Array<[string, bigint]>, Error>({
    queryKey: ['storedCurrencies'],
    queryFn: async () => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      // Get all data and transform to summary format
      const allData = await actor.getStoredCurrencies();
      return allData.map(([currency, data]) => [currency, BigInt(data.length)]);
    },
    enabled: !!actor && !isFetching,
    retry: customRetry,
    retryDelay: getRetryDelay,
    staleTime: 1 * 60 * 1000, // 1 minute
  });
}

/**
 * Hook to fetch self-selected coins for the current authenticated user
 * Uses progressive exponential backoff for retries
 * Now uses caller principal automatically from backend
 */
export function useGetSelfSelected(principalId: string): UseQueryResult<string[], Error> {
  const { actor, isFetching } = useActor();

  return useQuery<string[], Error>({
    queryKey: ['selfSelected', principalId],
    queryFn: async () => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      if (!principalId) {
        return [];
      }
      const data = await actor.getSelfSelected();
      return data;
    },
    enabled: !!actor && !isFetching && !!principalId,
    retry: customRetry,
    retryDelay: getRetryDelay,
    staleTime: 2 * 60 * 1000, // 2 minutes
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Hook to fetch coin supply information (total supply and circulating supply)
 * Uses progressive exponential backoff for retries
 */
export function useGetCoinSupply(coinName: string): UseQueryResult<CoinInfo | null, Error> {
  const { actor, isFetching } = useActor();

  return useQuery<CoinInfo | null, Error>({
    queryKey: ['coinSupply', coinName],
    queryFn: async () => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      const data = await actor.getCoinSupply(coinName);
      return data;
    },
    enabled: !!actor && !isFetching && !!coinName,
    retry: customRetry,
    retryDelay: getRetryDelay,
    staleTime: 5 * 60 * 1000, // 5 minutes
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Hook to fetch all coin supplies at once
 * Uses progressive exponential backoff for retries
 */
export function useGetAllCoinSupplies(): UseQueryResult<Array<[string, CoinInfo]>, Error> {
  const { actor, isFetching } = useActor();

  return useQuery<Array<[string, CoinInfo]>, Error>({
    queryKey: ['allCoinSupplies'],
    queryFn: async () => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      const data = await actor.getAllCoinSupplies();
      return data;
    },
    enabled: !!actor && !isFetching,
    retry: customRetry,
    retryDelay: getRetryDelay,
    staleTime: 5 * 60 * 1000, // 5 minutes
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Hook to fetch all users and their self-selected coin lists
 * Uses progressive exponential backoff for retries
 * Converts Principal to string for frontend use
 */
export function useGetAllUsers(): UseQueryResult<Array<[string, string[]]>, Error> {
  const { actor, isFetching } = useActor();

  return useQuery<Array<[string, string[]]>, Error>({
    queryKey: ['allUsers'],
    queryFn: async () => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      const data = await actor.getAllUsers();
      // Convert Principal to string for frontend use
      return data.map(([principal, coins]) => [principal.toString(), coins]);
    },
    enabled: !!actor && !isFetching,
    retry: customRetry,
    retryDelay: getRetryDelay,
    staleTime: 5 * 60 * 1000, // 5 minutes
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Mutation hook to delete a currency's data
 */
export function useDeleteCurrency() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (currency: string) => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      const result = await actor.deleteCurrencyData(currency);
      if (!result) {
        throw new Error('Failed to delete currency data');
      }
      return result;
    },
    onSuccess: () => {
      // Invalidate relevant queries to refetch data
      queryClient.invalidateQueries({ queryKey: ['storedCurrencies'] });
      queryClient.invalidateQueries({ queryKey: ['allStoredData'] });
    },
  });
}

/**
 * Mutation hook to add a coin to user's self-selected list
 * Now uses caller principal automatically from backend
 */
export function useAddSelfSelected() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      principalId, 
      coinName 
    }: { 
      principalId: string; 
      coinName: string;
    }) => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      await actor.addSelfSelected(coinName);
    },
    onSuccess: (_, variables) => {
      // Invalidate the self-selected query for this user
      queryClient.invalidateQueries({ queryKey: ['selfSelected', variables.principalId] });
      // Also invalidate allUsers query since it contains self-selected lists
      queryClient.invalidateQueries({ queryKey: ['allUsers'] });
    },
  });
}

/**
 * Mutation hook to remove a coin from user's self-selected list
 * Now uses caller principal automatically from backend
 */
export function useRemoveSelfSelected() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      principalId, 
      coinName 
    }: { 
      principalId: string; 
      coinName: string;
    }) => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      await actor.removeSelfSelected(coinName);
    },
    onSuccess: (_, variables) => {
      // Invalidate the self-selected query for this user
      queryClient.invalidateQueries({ queryKey: ['selfSelected', variables.principalId] });
      // Also invalidate allUsers query since it contains self-selected lists
      queryClient.invalidateQueries({ queryKey: ['allUsers'] });
    },
  });
}

/**
 * Mutation hook to set coin supply information
 */
export function useSetCoinSupply() {
  const { actor } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      coinName, 
      totalSupply, 
      circulatingSupply 
    }: { 
      coinName: string; 
      totalSupply: bigint; 
      circulatingSupply: bigint;
    }) => {
      if (!actor) {
        throw new Error('Actor not initialized');
      }
      await actor.setValueByCoinName(coinName, totalSupply, circulatingSupply);
    },
    onSuccess: (_, variables) => {
      // Invalidate the coin supply query for this coin
      queryClient.invalidateQueries({ queryKey: ['coinSupply', variables.coinName] });
      // Also invalidate all coin supplies query
      queryClient.invalidateQueries({ queryKey: ['allCoinSupplies'] });
    },
  });
}
