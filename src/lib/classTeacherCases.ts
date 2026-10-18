import { Case } from '../types';

/**
 * Class Teacher view logic.
 *
 * Presentation and counting rules for the Class Teacher desk only. The
 * disciplinary vocabulary (severity, status wording, evidence and CSV escaping)
 * is shared with the faculty screens rather than duplicated, so a case can
 * never be described two different ways in two places.
 */
import {
  facultyStatusLabel,
  formatDate,
  formatDateTime,
  severityLabel,
  sortByIncidentDateDesc,
} from './facultyCases';

export { formatDate, formatDateTime, severityLabel, facultyStatusLabel as statusLabel };

/**
 * A case belongs to this Class Teacher only when it is stamped with one of
 * their identities. The database already refuses to return anything else, so
 * this is defence in depth — and it means the same helpers are correct when
 * tested or reused against a list from anywhere.
 */
const isOnClassList = (c: Case, teacherKeys: string[]): boolean =>
  Boolean(c.classTeacherId) && teacherKeys.includes(c.classTeacherId as string);

/** Open and unresolved — the work a Class Teacher can still follow up. */
function isOpenCase(c: Case): boolean {
  return c.status !== 'RESOLVED' && c.status !== 'REJECTED' && c.status !== 'WITHDRAWN';
}

/**
 * Cases needing a Class Teacher's attention: open cases about their own
 * students. A resolved or closed case needs nothing further from them.
 */
export function needsFollowUp(c: Case, teacherKeys: string[]): boolean {
  return isOnClassList(c, teacherKeys) && isOpenCase(c);
}

export function countNeedsFollowUp(cases: Case[], teacherKeys: string[]): number {
  return distinct(cases).filter((c) => needsFollowUp(c, teacherKeys)).length;
}

export function distinct(cases: Case[]): Case[] {
  const seen = new Set<string>();
  return cases.filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
}

export interface ClassTeacherStudentRow {
  id: string;
  usn: string;
  fullName: string;
  email: string;
  classKey?: string;
  openCases: number;
  totalCases: number;
}

/** Student directory rows with the case counts a Class Teacher is allowed to know. */
export function buildStudentRows(
  students: { id: string; identifier?: string; fullName: string; email: string; classKey?: string }[],
  cases: Case[],
  teacherKeys: string[]
): ClassTeacherStudentRow[] {
  const counts = new Map<string, { open: number; total: number }>();
  for (const c of distinct(cases)) {
    if (!isOnClassList(c, teacherKeys)) continue;
    const key = (c.usn || c.studentId || '').toUpperCase();
    if (!key) continue;
    const entry = counts.get(key) || { open: 0, total: 0 };
    entry.total += 1;
    if (isOpenCase(c)) entry.open += 1;
    counts.set(key, entry);
  }

  return students.map((s) => {
    const key = (s.identifier || s.id).toUpperCase();
    const entry = counts.get(key);
    return {
      id: s.id,
      usn: s.identifier || s.id,
      fullName: s.fullName,
      email: s.email,
      classKey: s.classKey,
      openCases: entry?.open || 0,
      totalCases: entry?.total || 0,
    };
  });
}

export function filterStudentRows(rows: ClassTeacherStudentRow[], term: string): ClassTeacherStudentRow[] {
  const q = term.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) =>
    [r.fullName, r.usn, r.email].filter(Boolean).some((v) => v.toLowerCase().includes(q))
  );
}

/** Search within the case list (incident id, student, USN, violation). */
export function filterCases(cases: Case[], term: string): Case[] {
  const q = term.trim().toLowerCase();
  if (!q) return cases;
  return cases.filter((c) =>
    [c.id, c.studentName, c.usn, c.studentId, c.categoryName, c.violationClass, c.reporterName]
      .filter((v): v is string => Boolean(v))
      .some((v) => v.toLowerCase().includes(q))
  );
}

/** Newest incident first — the order every list on this desk uses. */
export const byIncidentDateDesc = sortByIncidentDateDesc;

/**
 * Follow-up observations, oldest first. The trail is written by the rules as
 * append-only, so this only ever renders what genuinely happened.
 */
export function observationsOf(c: Case) {
  return (c.followUpNotes || []).slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}