import useSWR from 'swr';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { ClassAssignment, Case, User } from '../types';

/**
 * Class Teacher data.
 *
 * Every read is scoped to the signed-in Class Teacher:
 *   • assignments  — the classes they hold
 *   • students     — the students in those classes
 *   • class cases  — reports concerning those students
 *   • own reports  — reports they filed themselves
 *
 * Reads are strict: a failure surfaces as an error state rather than being
 * flattened into an empty list, so "no students" is never confused with
 * "cannot read".
 */
const swrConfig = {
  keepPreviousData: true,
  revalidateOnFocus: true,
  revalidateOnReconnect: true,
  dedupingInterval: 2000,
};

/** The identities the security rules accept as "this user". */
export function useIdentityKeys(): string[] {
  const { user } = useAuth();
  if (!user || user.role !== 'CLASS_TEACHER') return [];
  return [user.id, user.identifier || ''];
}

export function useClassAssignments() {
  const keys = useIdentityKeys();
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    keys.length > 0 ? ['class-teacher-assignments', ...keys] : null,
    () => api.getClassAssignments(keys),
    swrConfig
  );

  return {
    assignments: (data || []) as ClassAssignment[],
    loading: isLoading,
    error,
    isValidating,
    refresh: mutate,
  };
}

export function useClassStudents() {
  const keys = useIdentityKeys();
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    keys.length > 0 ? ['class-teacher-students', ...keys] : null,
    () => api.getClassStudents(keys),
    swrConfig
  );

  return {
    students: (data || []) as User[],
    loading: isLoading,
    error,
    isValidating,
    refresh: mutate,
  };
}

/** Cases about this teacher's students — separate from their own reports. */
export function useClassCases() {
  const keys = useIdentityKeys();
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    keys.length > 0 ? ['class-teacher-cases', ...keys] : null,
    () => api.getClassTeacherCases(keys),
    swrConfig
  );

  return {
    cases: (data || []) as Case[],
    loading: isLoading,
    error,
    isValidating,
    refresh: mutate,
  };
}

/** Reports this teacher filed. Same scoping as the faculty hook. */
export function useClassTeacherOwnReports() {
  const keys = useIdentityKeys();
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    keys.length > 0 ? ['class-teacher-reports', ...keys] : null,
    () => api.getFacultyCases(keys),
    swrConfig
  );

  return {
    cases: (data || []) as Case[],
    loading: isLoading,
    error,
    isValidating,
    refresh: mutate,
  };
}