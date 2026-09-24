import useSWR from 'swr';
import { api } from '../lib/api';
import { Case, User } from '../types';

// Global SWR configuration for our hooks
const swrConfig = {
  // Keeps previous data while validating, avoiding loading states
  keepPreviousData: true,
  // Automatically revalidate when window gets focus
  revalidateOnFocus: true,
  // Revalidate on network reconnect
  revalidateOnReconnect: true,
  // Only dedup requests if they happen within 2 seconds
  dedupingInterval: 2000,
};

export function useCases() {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    'cases',
    () => api.getCases(),
    swrConfig
  );

  return { 
    cases: data || [], 
    loading: isLoading, // Only true on first load when cache is empty
    error,
    isValidating, // True during background fetch
    refresh: mutate
  };
}

export function useUsers() {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    'users',
    () => api.getAllUsers(),
    swrConfig
  );

  return { 
    users: data || [], 
    loading: isLoading, // Only true on first load when cache is empty
    error,
    isValidating,
    refresh: mutate
  };
}
