import useSWR from 'swr';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

/**
 * Faculty case data.
 *
 * Deliberately separate from the shared `useCases` hook: the shared store
 * swallows read failures and falls back to a local cache, which is right for
 * the monitoring dashboards but wrong for the faculty screens, where "no
 * reports" and "reports could not be loaded" must never look the same.
 *
 * Scope:
 *   • FACULTY — the read is restricted by Firestore rules to that member's own
 *     reports, and a failed read is surfaced rather than hidden behind an
 *     empty list.
 *   • HOD / ADMIN — the shared read is used unchanged. These roles may open a
 *     faculty report detail page and are entitled to the full record set; their
 *     behaviour must not change.
 */
const swrConfig = {
  keepPreviousData: true,
  revalidateOnFocus: true,
  revalidateOnReconnect: true,
  dedupingInterval: 2000,
};

export function useFacultyCases() {
  const { user } = useAuth();

  const isFaculty = user?.role === 'FACULTY';
  const usesSharedStore = Boolean(user) && !isFaculty;

  const key = isFaculty ? ['faculty-cases', user?.id] : usesSharedStore ? 'cases' : null;

  // Both identities the rules accept for the reporter field: the account uid
  // and the staff identifier issued with the role claim.
  const reporterKeys = isFaculty ? [user!.id, user!.identifier || ''] : [];

  const { data, error, isLoading, isValidating, mutate } = useSWR(
    key,
    () => (isFaculty ? api.getFacultyCases(reporterKeys) : api.getCases()),
    swrConfig
  );

  return {
    cases: data || [],
    loading: isLoading,
    error,
    isValidating,
    refresh: mutate,
  };
}