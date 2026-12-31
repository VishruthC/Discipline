import { Case } from '../types';
import { daysBetween, normaliseDay, todayDay } from './dates';

/**
 * One definition of an overdue disciplinary action, shared by dashboards,
 * case details and reports.
 *
 * A follow-up is overdue only when the Discipline Committee recorded a
 * compliance deadline, that calendar day has passed, and completion has not
 * been recorded. An action without a deadline is unmeasured, never overdue.
 */
export function isActionOverdue(c: Case, now: Date = new Date()): boolean {
  const deadline = normaliseDay(c.disciplinaryAction?.deadline);
  if (!deadline) return false;
  if (c.disciplinaryAction?.completedAt) return false;
  return deadline < todayDay(now);
}

/** Whole days past the deadline, or null when the action is not overdue. */
export function actionOverdueDays(c: Case, now: Date = new Date()): number | null {
  if (!isActionOverdue(c, now)) return null;
  const deadline = normaliseDay(c.disciplinaryAction?.deadline);
  if (!deadline) return null;
  return daysBetween(deadline, todayDay(now));
}
