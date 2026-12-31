import useSWR from 'swr';
import { api } from '../lib/api';
import { Case, DisciplinaryActionType, User, ViolationCategory } from '../types';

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

export function useCounsellingRecords() {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    'counselling_records',
    () => api.getCounsellingRecords(),
    swrConfig
  );

  return {
    records: data || [],
    loading: isLoading,
    error,
    isValidating,
    refresh: mutate
  };
}

export function useParentMeetings() {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    'parent_meetings',
    () => api.getParentMeetings(),
    swrConfig
  );

  return {
    meetings: data || [],
    loading: isLoading,
    error,
    isValidating,
    refresh: mutate
  };
}

// Violation categories — admin-managed taxonomy from the Firestore
// `categories` collection. The reporting form uses this: enabled categories
// only, with loading/error exposed so an empty list is never faked by a
// failed read.
export function useCategories() {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    'categories',
    () => api.getCategories(),
    swrConfig
  );

  return {
    categories: ((data || []) as ViolationCategory[]).filter((c) => !c.disabled),
    loading: isLoading,
    error,
    isValidating,
    refresh: mutate
  };
}

// Full taxonomy including disabled entries — administrator configuration view.
// Shares the same SWR cache key as useCategories.
export function useAllCategories() {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    'categories',
    () => api.getCategories(),
    swrConfig
  );

  return {
    categories: (data || []) as ViolationCategory[],
    loading: isLoading,
    error,
    isValidating,
    refresh: mutate
  };
}

// Disciplinary action types — admin-managed taxonomy from the Firestore
// `action_types` collection. The ten defaults are seeded by
// `npm run seed:action-types`; administrators can add or restore types.
export function useActionTypes() {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    'action_types',
    () => api.getActionTypes(),
    swrConfig
  );

  return {
    actionTypes: (data || []) as DisciplinaryActionType[],
    loading: isLoading,
    error,
    isValidating,
    refresh: mutate
  };
}
