import { Case, CaseStatus, SeverityLevel } from '../types';

/**
 * Faculty-specific case logic.
 *
 * Single source of truth for how the Faculty role counts, filters, labels and
 * exports its own reports, used by the Faculty Dashboard, Report Violation and
 * My Reports so every faculty screen answers the same question the same way.
 *
 * Scope note: Firestore rules already restrict a faculty member to the reports
 * they filed (`reported_by` / `reportedBy` equal to the caller's uid or staff
 * identifier). Everything here operates on that authorised list only — it never
 * widens visibility and never reaches another role's data.
 */

// ── STATUS MODEL ───────────────────────────────────────────────────────
// A case is closed once the lifecycle concludes; everything else is open work.
const CLOSED_STATUSES: CaseStatus[] = ['RESOLVED', 'REJECTED', 'WITHDRAWN'];

// "Beyond intake": the report has been picked up by the institution and is
// waiting on a decision. REPORTED is deliberately excluded — a freshly filed
// report is simply queued for HOD intake, it is not pending anything.
const BEYOND_INTAKE_STATUSES: CaseStatus[] = [
  'HOD_REVIEW',
  'AWAITING_STUDENT_RESPONSE',
  'STUDENT_RESPONSE_SUBMITTED',
  'COMMITTEE_REVIEW',
  'ACTION_ASSIGNED',
];

const isOpenCase = (c: Case) => !CLOSED_STATUSES.includes(c.status);
export const isClosedCase = (c: Case) => CLOSED_STATUSES.includes(c.status);
const needsReview = (c: Case) => BEYOND_INTAKE_STATUSES.includes(c.status);

/**
 * Distinct incidents only. The same case id can appear twice in a merged
 * Firestore/local list, so counting happens over a de-duplicated set.
 */
export function distinctCases(cases: Case[]): Case[] {
  const seen = new Set<string>();
  return cases.filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
}

/** Open incidents — resolved, rejected and withdrawn cases are excluded. */
export function countOpenCases(cases: Case[]): number {
  return distinctCases(cases).filter(isOpenCase).length;
}

/** Open incidents that are past intake and waiting on a decision. */
export function countNeedsReview(cases: Case[]): number {
  return distinctCases(cases).filter((c) => isOpenCase(c) && needsReview(c)).length;
}

/**
 * Repeat cases — students with at least two DISTINCT incident reports.
 * Students are keyed by USN (falling back to the student record id), so the
 * same student is never counted twice under a name spelling or a local copy.
 * Duplicate representations of one incident never inflate the count.
 */
export function countRepeatStudents(cases: Case[], options: { since?: string } = {}): number {
  const since = options.since ? new Date(options.since).getTime() : null;
  const byStudent = new Map<string, Set<string>>();

  for (const c of distinctCases(cases)) {
    const key = studentKey(c);
    if (!key) continue;

    if (since !== null) {
      const at = new Date(c.incidentDate || c.createdAt).getTime();
      if (Number.isNaN(at) || at < since) continue;
    }

    if (!byStudent.has(key)) byStudent.set(key, new Set());
    byStudent.get(key)!.add(c.id);
  }

  let repeat = 0;
  byStudent.forEach((ids) => {
    if (ids.size >= 2) repeat += 1;
  });
  return repeat;
}

/** Stable identity for a student across records: USN first, then record id. */
function studentKey(c: Case): string {
  return (c.usn || c.studentId || '').trim().toLowerCase();
}

// ── SEVERITY ───────────────────────────────────────────────────────────
// The requirements document defines four severity levels. The case schema's
// canonical stored values are unchanged (other roles read and filter on them);
// the faculty screens present the document's wording and store the canonical
// value.
export interface FacultySeverityOption {
  /** Canonical value persisted on the case record. */
  value: SeverityLevel;
  /** Wording shown to faculty, exactly as the document states it. */
  label: string;
}

export const FACULTY_SEVERITIES: FacultySeverityOption[] = [
  { value: 'MINOR', label: 'Low' },
  { value: 'MODERATE', label: 'Medium' },
  { value: 'MAJOR', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' },
];

export function isFacultySeverity(value: string): value is SeverityLevel {
  return FACULTY_SEVERITIES.some((s) => s.value === value);
}

/**
 * Document wording for a stored severity. Records written before this change
 * (and any unexpected legacy value) fall back to the stored value itself rather
 * than being rewritten or hidden.
 */
export function severityLabel(value?: string): string {
  const match = FACULTY_SEVERITIES.find((s) => s.value === value);
  return match ? match.label : value || '—';
}

// ── STATUS WORDING ──────────────────────────────────────────────────────
// An allegation is not a finding: nothing here claims misconduct was proven.
export function facultyStatusLabel(status: CaseStatus): string {
  switch (status) {
    case 'REPORTED':
      return 'Awaiting HOD review';
    case 'HOD_REVIEW':
      return 'Under HOD review';
    case 'AWAITING_STUDENT_RESPONSE':
      return 'Awaiting student response';
    case 'STUDENT_RESPONSE_SUBMITTED':
      return 'Response received — with committee';
    case 'COMMITTEE_REVIEW':
      return 'Under committee review';
    case 'ACTION_ASSIGNED':
      return 'Decision recorded — action pending';
    case 'RESOLVED':
      return 'Closed — decision recorded';
    case 'REJECTED':
      return 'Closed — not taken forward';
    case 'WITHDRAWN':
      return 'Withdrawn';
    default:
      return String(status).replace(/_/g, ' ');
  }
}

export function isPendingStatus(status: CaseStatus): boolean {
  return !CLOSED_STATUSES.includes(status);
}

// ── FILTERS ─────────────────────────────────────────────────────────────
export interface FacultyFilters {
  department: string; // 'ALL' or a department code
  severity: string; // 'ALL' or a canonical SeverityLevel
  search: string;
  /** Inclusive ISO date (yyyy-mm-dd) applied to the incident date. */
  from: string;
  /** Inclusive ISO date (yyyy-mm-dd) applied to the incident date. */
  to: string;
}

export const EMPTY_FILTERS: FacultyFilters = {
  department: 'ALL',
  severity: 'ALL',
  search: '',
  from: '',
  to: '',
};

export function hasActiveFilters(f: FacultyFilters): boolean {
  return f.department !== 'ALL' || f.severity !== 'ALL' || f.search.trim() !== '' || Boolean(f.from || f.to);
}

const normDept = (value?: string) => (value || '').replace(/\s+/g, '').toUpperCase();

export function matchesFacultyFilters(c: Case, filters: FacultyFilters): boolean {
  // Department — compared on a normalised code so "BCA" and "BCA " are the
  // same department. Records with no department are only visible under "All".
  if (filters.department !== 'ALL' && normDept(c.department) !== normDept(filters.department)) {
    return false;
  }

  if (filters.severity !== 'ALL' && c.severity !== filters.severity) return false;

  const term = filters.search.trim().toLowerCase();
  if (term) {
    const haystack = [c.id, c.studentName, c.usn, c.studentId, c.reporterName]
      .filter((v): v is string => Boolean(v))
      .map((v) => v.toLowerCase());
    if (!haystack.some((v) => v.includes(term))) return false;
  }

  if (filters.from || filters.to) {
    // Filter on the incident date (what the report describes), falling back to
    // the submission timestamp only when no incident date was recorded.
    const raw = c.incidentDate || c.createdAt;
    const incidentDay = raw ? raw.slice(0, 10) : '';
    if (!incidentDay) return false;
    if (filters.from && incidentDay < filters.from) return false;
    if (filters.to && incidentDay > filters.to) return false;
  }

  return true;
}

export function applyFacultyFilters(cases: Case[], filters: FacultyFilters): Case[] {
  return distinctCases(cases).filter((c) => matchesFacultyFilters(c, filters));
}

/** Newest first, using the real timestamps the record stores. */
export function sortByMostRecent(cases: Case[]): Case[] {
  const time = (c: Case) => new Date(c.updatedAt || c.createdAt || 0).getTime();
  return [...cases].sort((a, b) => time(b) - time(a));
}

export function sortByIncidentDateDesc(cases: Case[]): Case[] {
  const time = (c: Case) => new Date(c.incidentDate || c.createdAt || 0).getTime();
  return [...cases].sort((a, b) => time(b) - time(a));
}

/** Departments present in the faculty member's own reports, plus the seeded codes. */
export function departmentsOf(cases: Case[]): string[] {
  const found = new Set<string>();
  for (const c of cases) {
    const dept = (c.department || '').trim();
    if (dept) found.add(dept.toUpperCase());
  }
  return Array.from(found).sort();
}

// ── RECENT ACTIVITY ─────────────────────────────────────────────────────
// Built only from timestamps the record actually stores — no audit collection
// exists in this architecture, so nothing is invented. Narrative text from
// other roles (committee remarks, the student's explanation) is deliberately
// excluded: the reporter sees that a stage happened, not its private content.
export interface FacultyEvent {
  key: string;
  caseId: string;
  studentLabel: string;
  categoryLabel: string;
  label: string;
  at: string;
}

export function recentFacultyEvents(cases: Case[], limit = 6): FacultyEvent[] {
  const events: FacultyEvent[] = [];

  const push = (c: Case, key: string, label: string, at?: string) => {
    if (!at) return;
    const parsed = new Date(at);
    if (Number.isNaN(parsed.getTime())) return;
    events.push({
      key: `${c.id}:${key}`,
      caseId: c.id,
      studentLabel: c.studentName || c.usn || c.studentId || 'Student',
      categoryLabel: c.violationClass || c.categoryName || 'Disciplinary case',
      label,
      at,
    });
  };

  for (const c of distinctCases(cases)) {
    push(c, 'filed', 'Incident report filed', c.createdAt);
    push(c, 'response', 'Student explanation submitted', c.studentResponse?.submittedAt);
    push(c, 'decision', 'Decision recorded by committee', c.disciplinaryAction?.createdAt);
    push(c, 'closed', 'Case closed', c.resolvedAt);
  }

  return events
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
}

// ── CSV EXPORT ──────────────────────────────────────────────────────────
// RFC 4180 escaping: every field is quoted, inner quotes are doubled, and new
// lines stay inside the quoted field rather than breaking the row.
export function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return '""';
  const text = String(value).replace(/\r\n|\r|\n/g, '\n');
  return `"${text.replace(/"/g, '""')}"`;
}

const CSV_HEADERS = [
  'Case ID',
  'Student Name',
  'USN',
  'Department',
  'Semester',
  'Incident Date',
  'Incident Time',
  'Violation',
  'Severity',
  'Status',
  'Location',
  'Reported By',
  'Reported On',
  'Description',
];

export const FACULTY_CSV_FILENAME = 'faculty_incident_reports.csv';

/**
 * Exports exactly the records passed in (the faculty member's own reports, as
 * narrowed by the active filters) — never a wider set.
 */
export function buildFacultyCsv(cases: Case[]): string {
  const rows = distinctCases(cases).map((c) =>
    [
      c.id,
      c.studentName,
      c.usn || c.studentId,
      c.department,
      c.semester,
      c.incidentDate,
      c.incidentTime,
      c.violationClass || c.categoryName,
      severityLabel(c.severity),
      facultyStatusLabel(c.status),
      c.location,
      c.reporterName,
      c.createdAt,
      c.description,
    ]
      .map(escapeCsvValue)
      .join(',')
  );

  return [CSV_HEADERS.map(escapeCsvValue).join(','), ...rows].join('\r\n');
}

/** Triggers the download. Returns false (and reports) instead of failing silently. */
export function downloadCsv(filename: string, contents: string): { ok: boolean; message: string } {
  try {
    if (!contents) return { ok: false, message: 'There was nothing to export.' };
    const blob = new Blob([`\uFEFF${contents}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Release the object URL once the browser has started the download.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, message: '' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'The export could not be generated.',
    };
  }
}

export function formatDateTime(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}