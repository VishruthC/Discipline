import { Case, CaseStatus, CounsellingRecord, ParentMeeting, SeverityLevel } from '../types';
import {
  addDays,
  daysBetween,
  normaliseDay,
  startOfAcademicYear,
  startOfMonth,
  todayDay,
} from './dates';
import { buildCsv } from './csv';
import { isActionOverdue } from './disciplineActions';
import { isCounsellingFollowUpDue } from './counselling';
import { isMeetingFollowUpDue, isMeetingPending, summariseParentMeetings } from './parentMeetings';

/**
 * The institutional report set.
 *
 * Every figure is derived from records the signed-in user is allowed to read.
 * Nothing is estimated, projected or invented: a report with no matching
 * records says so, and a field the workflow does not record (such as a
 * disciplinary-action deadline before the committee captures one) is shown as
 * unrecorded rather than guessed.
 *
 * Keep the builders pure — they are exercised directly by
 * scripts/verify-reports.ts without a browser or a database.
 */

export type ReportId =
  | 'case-register'
  | 'department-workload'
  | 'overdue-follow-ups'
  | 'awaiting-student-response'
  | 'repeat-students'
  | 'incidents-by-category'
  | 'incidents-by-severity'
  | 'disciplinary-actions'
  | 'parent-meetings'
  | 'counselling-sessions';

export type ReportPeriod = 'ALL' | 'ACADEMIC_YEAR' | 'THIS_MONTH' | 'LAST_30_DAYS';

export interface ReportColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
  /** Long free text is truncated in the table; the full value stays in the CSV. */
  truncate?: boolean;
}

export type ReportRow = Record<string, string | number>;

export interface ReportSummaryItem {
  label: string;
  value: string | number;
}

export interface ReportResult {
  columns: ReportColumn[];
  rows: ReportRow[];
  summary: ReportSummaryItem[];
  emptyTitle: string;
  emptyBody: string;
}

export interface ReportData {
  cases: Case[];
  meetings: ParentMeeting[];
  counselling: CounsellingRecord[];
}

export interface ReportDefinition {
  id: ReportId;
  name: string;
  description: string;
  /** Snapshot reports describe the current state and ignore the period filter. */
  supportsPeriod: boolean;
  dateBasis: string;
  build: (data: ReportData, period: ReportPeriod, now: Date) => ReportResult;
}

export const PERIOD_OPTIONS: Array<{ value: ReportPeriod; label: string }> = [
  { value: 'ALL', label: 'All time' },
  { value: 'ACADEMIC_YEAR', label: 'This academic year' },
  { value: 'THIS_MONTH', label: 'This month' },
  { value: 'LAST_30_DAYS', label: 'Last 30 days' },
];

// ── Domain labels ───────────────────────────────────────────────────────

const STATUS_LABELS: Record<CaseStatus, string> = {
  REPORTED: 'Reported',
  HOD_REVIEW: 'HOD review',
  AWAITING_STUDENT_RESPONSE: 'Awaiting student response',
  STUDENT_RESPONSE_SUBMITTED: 'Student response submitted',
  COMMITTEE_REVIEW: 'Committee review',
  ACTION_ASSIGNED: 'Action assigned',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

const SEVERITY_LABELS: Record<SeverityLevel, string> = {
  MINOR: 'Minor',
  MODERATE: 'Moderate',
  MAJOR: 'Major',
  CRITICAL: 'Critical',
};

const SEVERITY_ORDER: SeverityLevel[] = ['CRITICAL', 'MAJOR', 'MODERATE', 'MINOR'];

const CLOSED_STATUSES: CaseStatus[] = ['RESOLVED', 'REJECTED', 'WITHDRAWN'];
const UNDER_REVIEW_STATUSES: CaseStatus[] = [
  'HOD_REVIEW',
  'STUDENT_RESPONSE_SUBMITTED',
  'COMMITTEE_REVIEW',
];

const statusLabel = (status: CaseStatus): string => STATUS_LABELS[status] ?? status;
const severityLabel = (severity: SeverityLevel): string => SEVERITY_LABELS[severity] ?? severity;
const isOpenCase = (c: Case): boolean => !CLOSED_STATUSES.includes(c.status);
const isUnderReview = (c: Case): boolean => UNDER_REVIEW_STATUSES.includes(c.status);
const isSerious = (c: Case): boolean => c.severity === 'MAJOR' || c.severity === 'CRITICAL';
const studentName = (c: Case): string => c.studentName?.trim() || 'Unknown student';
const studentUsn = (c: Case): string => c.usn || c.studentId || '';
const studentKey = (c: Case): string =>
  (c.usn || c.studentId || c.studentName || c.id).trim().toUpperCase();
const departmentOf = (c: Case): string => c.department?.trim() || 'Unassigned';

const caseSortDay = (c: Case): string =>
  normaliseDay(c.incidentDate) || normaliseDay(c.createdAt) || '0000-00-00';
const byIncidentDesc = (a: Case, b: Case): number => caseSortDay(b).localeCompare(caseSortDay(a));

const actionDay = (c: Case): string | null => normaliseDay(c.disciplinaryAction?.createdAt);

// ── Period handling ─────────────────────────────────────────────────────

export function periodRange(
  period: ReportPeriod,
  now: Date = new Date()
): { start: string | null; end: string | null; label: string } {
  const today = todayDay(now);
  switch (period) {
    case 'THIS_MONTH':
      return { start: startOfMonth(today), end: today, label: 'This month' };
    case 'LAST_30_DAYS':
      return { start: addDays(today, -29), end: today, label: 'Last 30 days' };
    case 'ACADEMIC_YEAR':
      return { start: startOfAcademicYear(today), end: today, label: 'This academic year' };
    case 'ALL':
    default:
      return { start: null, end: null, label: 'All time' };
  }
}

/**
 * A record with no readable date cannot be proven to fall inside a period, so
 * it is excluded once a period is applied. The report footer states this.
 */
export function matchesPeriod(
  value: string | undefined | null,
  period: ReportPeriod,
  now: Date = new Date()
): boolean {
  if (period === 'ALL') return true;
  const day = normaliseDay(value);
  if (!day) return false;
  const { start, end } = periodRange(period, now);
  return (!start || day >= start) && (!end || day <= end);
}

// ── 1. Case register ────────────────────────────────────────────────────

function buildCaseRegister(data: ReportData, period: ReportPeriod, now: Date): ReportResult {
  const matching = data.cases
    .filter((c) => matchesPeriod(c.incidentDate || c.createdAt, period, now))
    .sort(byIncidentDesc);

  return {
    columns: [
      { key: 'caseId', label: 'Case' },
      { key: 'student', label: 'Student' },
      { key: 'usn', label: 'USN' },
      { key: 'department', label: 'Department' },
      { key: 'category', label: 'Category' },
      { key: 'severity', label: 'Severity' },
      { key: 'status', label: 'Status' },
      { key: 'incident', label: 'Incident date' },
      { key: 'reported', label: 'Reported' },
      { key: 'action', label: 'Action' },
      { key: 'deadline', label: 'Deadline' },
    ],
    rows: matching.map((c) => ({
      caseId: c.id,
      student: studentName(c),
      usn: studentUsn(c) || '—',
      department: departmentOf(c),
      category: c.categoryName?.trim() || 'Uncategorised',
      severity: severityLabel(c.severity),
      status: statusLabel(c.status),
      incident: normaliseDay(c.incidentDate) || '—',
      reported: normaliseDay(c.createdAt) || '—',
      action: c.disciplinaryAction?.actionTypeName || '—',
      deadline: normaliseDay(c.disciplinaryAction?.deadline) || '—',
    })),
    summary: [
      { label: 'Cases', value: matching.length },
      { label: 'Open', value: matching.filter(isOpenCase).length },
      { label: 'Resolved', value: matching.filter((c) => c.status === 'RESOLVED').length },
      { label: 'Major or critical', value: matching.filter(isSerious).length },
    ],
    emptyTitle: 'No cases in this period',
    emptyBody:
      'Choose a wider period, or confirm that incident reports have been filed. No case is hidden from this register by status.',
  };
}

// ── 2. Department workload ──────────────────────────────────────────────

function buildDepartmentWorkload(data: ReportData, _period: ReportPeriod, now: Date): ReportResult {
  const today = todayDay(now);
  const openCases = data.cases.filter(isOpenCase);

  const groups = new Map<string, Case[]>();
  for (const c of openCases) {
    const department = departmentOf(c);
    const list = groups.get(department);
    if (list) list.push(c);
    else groups.set(department, [c]);
  }

  // Overdue follow-ups belong to resolved cases too, so they are counted
  // across the department's whole register, not only its open cases.
  const overdueByDepartment = new Map<string, number>();
  for (const c of data.cases) {
    if (isActionOverdue(c, now)) {
      const department = departmentOf(c);
      overdueByDepartment.set(department, (overdueByDepartment.get(department) ?? 0) + 1);
    }
  }

  const departments = Array.from(groups.entries())
    .map(([department, list]) => {
      const oldest = list
        .map((c) => normaliseDay(c.incidentDate) || normaliseDay(c.createdAt))
        .filter((day): day is string => Boolean(day))
        .sort()[0];
      return {
        department,
        open: list.length,
        underReview: list.filter(isUnderReview).length,
        serious: list.filter(isSerious).length,
        overdue: overdueByDepartment.get(department) ?? 0,
        oldestDays: oldest ? daysBetween(oldest, today) ?? 0 : 0,
        oldestCase: list.sort(byIncidentDesc)[list.length - 1]?.id ?? '—',
      };
    })
    .sort((a, b) => b.open - a.open || a.department.localeCompare(b.department));

  return {
    columns: [
      { key: 'department', label: 'Department' },
      { key: 'open', label: 'Open', align: 'right' },
      { key: 'underReview', label: 'Under review', align: 'right' },
      { key: 'serious', label: 'Serious', align: 'right' },
      { key: 'overdue', label: 'Overdue follow-ups', align: 'right' },
      { key: 'oldestDays', label: 'Oldest open (days)', align: 'right' },
      { key: 'oldestCase', label: 'Oldest case' },
    ],
    rows: departments,
    summary: [
      { label: 'Departments with open cases', value: departments.length },
      { label: 'Open cases', value: openCases.length },
      { label: 'Serious open cases', value: openCases.filter(isSerious).length },
      {
        label: 'Overdue follow-ups',
        value: data.cases.filter((c) => isActionOverdue(c, now)).length,
      },
    ],
    emptyTitle: 'No open cases',
    emptyBody:
      'Every case on record is resolved, rejected or withdrawn. Department workload appears here as soon as a case is open.',
  };
}

// ── 3. Overdue follow-ups ───────────────────────────────────────────────

function buildOverdueFollowUps(data: ReportData, _period: ReportPeriod, now: Date): ReportResult {
  const today = todayDay(now);

  const overdue = data.cases
    .map((c) => ({ c, deadline: normaliseDay(c.disciplinaryAction?.deadline) }))
    .filter(({ c }) => isActionOverdue(c, now))
    .sort((a, b) => a.deadline!.localeCompare(b.deadline!));

  const oldestDays = overdue.reduce((max, { deadline }) => {
    const days = daysBetween(deadline!, today) ?? 0;
    return Math.max(max, days);
  }, 0);

  return {
    columns: [
      { key: 'caseId', label: 'Case' },
      { key: 'student', label: 'Student' },
      { key: 'usn', label: 'USN' },
      { key: 'department', label: 'Department' },
      { key: 'action', label: 'Action' },
      { key: 'assignedBy', label: 'Assigned by' },
      { key: 'deadline', label: 'Deadline' },
      { key: 'daysOverdue', label: 'Days overdue', align: 'right' },
      { key: 'caseStatus', label: 'Case status' },
    ],
    rows: overdue.map(({ c, deadline }) => ({
      caseId: c.id,
      student: studentName(c),
      usn: studentUsn(c) || '—',
      department: departmentOf(c),
      action: c.disciplinaryAction?.actionTypeName || '—',
      assignedBy: c.disciplinaryAction?.assignedBy || '—',
      deadline: deadline!,
      daysOverdue: daysBetween(deadline!, today) ?? 0,
      caseStatus: statusLabel(c.status),
    })),
    summary: [
      { label: 'Overdue follow-ups', value: overdue.length },
      { label: 'Oldest overdue (days)', value: oldestDays },
      {
        label: 'Departments affected',
        value: new Set(overdue.map(({ c }) => departmentOf(c))).size,
      },
    ],
    emptyTitle: 'No follow-up is past its deadline',
    emptyBody:
      'A follow-up becomes overdue only when the Discipline Committee has recorded a compliance deadline and that date has passed. Actions without a recorded deadline are not counted here.',
  };
}

// ── 4. Awaiting student response ────────────────────────────────────────

function buildAwaitingStudentResponse(
  data: ReportData,
  _period: ReportPeriod,
  now: Date
): ReportResult {
  const today = todayDay(now);

  const waiting = data.cases
    .filter((c) => c.status === 'AWAITING_STUDENT_RESPONSE')
    .map((c) => {
      const since = normaliseDay(c.updatedAt) || normaliseDay(c.createdAt);
      return {
        c,
        since,
        days: since ? Math.max(0, daysBetween(since, today) ?? 0) : null,
      };
    })
    .sort((a, b) => (b.days ?? 0) - (a.days ?? 0));

  const measured = waiting.map((w) => w.days).filter((d): d is number => d !== null);
  const average =
    measured.length === 0
      ? 0
      : Math.round(measured.reduce((total, d) => total + d, 0) / measured.length);

  return {
    columns: [
      { key: 'caseId', label: 'Case' },
      { key: 'student', label: 'Student' },
      { key: 'usn', label: 'USN' },
      { key: 'department', label: 'Department' },
      { key: 'severity', label: 'Severity' },
      { key: 'since', label: 'Forwarded' },
      { key: 'daysWaiting', label: 'Days waiting', align: 'right' },
    ],
    rows: waiting.map(({ c, since, days }) => ({
      caseId: c.id,
      student: studentName(c),
      usn: studentUsn(c) || '—',
      department: departmentOf(c),
      severity: severityLabel(c.severity),
      since: since || '—',
      daysWaiting: days ?? '—',
    })),
    summary: [
      { label: 'Awaiting a response', value: waiting.length },
      { label: 'Oldest wait (days)', value: measured.length > 0 ? Math.max(...measured) : 0 },
      { label: 'Average wait (days)', value: average },
    ],
    emptyTitle: 'No case is waiting on a student',
    emptyBody:
      'Cases appear here after the HOD forwards them and before the student submits a written response.',
  };
}

// ── 5. Repeat students ──────────────────────────────────────────────────

function buildRepeatStudents(data: ReportData, period: ReportPeriod, now: Date): ReportResult {
  const matching = data.cases.filter((c) =>
    matchesPeriod(c.incidentDate || c.createdAt, period, now)
  );

  const groups = new Map<string, Case[]>();
  for (const c of matching) {
    const key = studentKey(c);
    const list = groups.get(key);
    if (list) list.push(c);
    else groups.set(key, [c]);
  }

  const repeat = Array.from(groups.values())
    .filter((list) => list.length > 1)
    .map((list) => {
      const sorted = [...list].sort(byIncidentDesc);
      const first = sorted[0];
      const categories = Array.from(
        new Set(list.map((c) => c.categoryName?.trim() || 'Uncategorised'))
      ).sort();
      return {
        student: studentName(first),
        usn: studentUsn(first) || '—',
        department: departmentOf(first),
        cases: list.length,
        open: list.filter(isOpenCase).length,
        serious: list.filter(isSerious).length,
        latest: normaliseDay(first.incidentDate) || '—',
        categories: categories.join('; '),
      };
    })
    .sort((a, b) => b.cases - a.cases || a.student.localeCompare(b.student));

  return {
    columns: [
      { key: 'student', label: 'Student' },
      { key: 'usn', label: 'USN' },
      { key: 'department', label: 'Department' },
      { key: 'cases', label: 'Cases', align: 'right' },
      { key: 'open', label: 'Open', align: 'right' },
      { key: 'serious', label: 'Serious', align: 'right' },
      { key: 'latest', label: 'Latest incident' },
      { key: 'categories', label: 'Categories', truncate: true },
    ],
    rows: repeat,
    summary: [
      { label: 'Students with repeat cases', value: repeat.length },
      { label: 'Most cases (one student)', value: repeat[0]?.cases ?? 0 },
      {
        label: 'Cases involving those students',
        value: repeat.reduce((total, r) => total + r.cases, 0),
      },
    ],
    emptyTitle: 'No student has more than one case in this period',
    emptyBody:
      'A student appears here from their second case onwards. Widen the period to check earlier incidents.',
  };
}

// ── 6. Incidents by category ────────────────────────────────────────────

function buildIncidentsByCategory(data: ReportData, period: ReportPeriod, now: Date): ReportResult {
  const matching = data.cases.filter((c) =>
    matchesPeriod(c.incidentDate || c.createdAt, period, now)
  );

  const groups = new Map<string, Case[]>();
  for (const c of matching) {
    const category = c.categoryName?.trim() || 'Uncategorised';
    const list = groups.get(category);
    if (list) list.push(c);
    else groups.set(category, [c]);
  }

  const categories = Array.from(groups.entries())
    .map(([category, list]) => ({
      category,
      total: list.length,
      open: list.filter(isOpenCase).length,
      resolved: list.filter((c) => c.status === 'RESOLVED').length,
      share: matching.length === 0 ? 0 : Math.round((list.length / matching.length) * 100),
    }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));

  return {
    columns: [
      { key: 'category', label: 'Category' },
      { key: 'total', label: 'Cases', align: 'right' },
      { key: 'open', label: 'Open', align: 'right' },
      { key: 'resolved', label: 'Resolved', align: 'right' },
      { key: 'share', label: 'Share (%)', align: 'right' },
    ],
    rows: categories,
    summary: [
      { label: 'Categories represented', value: categories.length },
      { label: 'Cases in period', value: matching.length },
      {
        label: 'Largest category',
        value: categories[0] ? `${categories[0].category} (${categories[0].total})` : '—',
      },
    ],
    emptyTitle: 'No cases in this period',
    emptyBody:
      'Category totals are drawn from recorded incident reports. Widen the period or confirm that reports have been filed.',
  };
}

// ── 7. Incidents by severity ────────────────────────────────────────────

function buildIncidentsBySeverity(data: ReportData, period: ReportPeriod, now: Date): ReportResult {
  const matching = data.cases.filter((c) =>
    matchesPeriod(c.incidentDate || c.createdAt, period, now)
  );

  const severities =
    matching.length === 0
      ? []
      : SEVERITY_ORDER.map((severity) => {
          const list = matching.filter((c) => c.severity === severity);
          return {
            severity: severityLabel(severity),
            total: list.length,
            open: list.filter(isOpenCase).length,
            resolved: list.filter((c) => c.status === 'RESOLVED').length,
            share: Math.round((list.length / matching.length) * 100),
          };
        });

  return {
    columns: [
      { key: 'severity', label: 'Severity' },
      { key: 'total', label: 'Cases', align: 'right' },
      { key: 'open', label: 'Open', align: 'right' },
      { key: 'resolved', label: 'Resolved', align: 'right' },
      { key: 'share', label: 'Share (%)', align: 'right' },
    ],
    rows: severities,
    summary: [
      { label: 'Cases in period', value: matching.length },
      { label: 'Major or critical', value: matching.filter(isSerious).length },
      { label: 'Still open', value: matching.filter(isOpenCase).length },
    ],
    emptyTitle: 'No cases in this period',
    emptyBody:
      'Every severity level is listed once cases exist, including levels with no incidents. Widen the period to include earlier records.',
  };
}

// ── 8. Disciplinary actions issued ──────────────────────────────────────

function complianceState(c: Case, today: string): string {
  const action = c.disciplinaryAction;
  if (!action) return 'No action recorded';
  if (action.completedAt) {
    const completed = normaliseDay(action.completedAt);
    return completed ? `Completed ${completed}` : 'Completed';
  }
  const deadline = normaliseDay(action.deadline);
  if (!deadline) return 'No deadline recorded';
  if (deadline < today) {
    const days = daysBetween(deadline, today) ?? 0;
    return `Overdue by ${days} day${days === 1 ? '' : 's'}`;
  }
  if (deadline === today) return 'Due today';
  const days = daysBetween(today, deadline) ?? 0;
  return `Due in ${days} day${days === 1 ? '' : 's'}`;
}

function buildDisciplinaryActions(data: ReportData, period: ReportPeriod, now: Date): ReportResult {
  const today = todayDay(now);

  const matching = data.cases
    .filter((c) => c.disciplinaryAction)
    .filter((c) => matchesPeriod(actionDay(c) || c.updatedAt, period, now))
    .sort((a, b) => (actionDay(b) || '').localeCompare(actionDay(a) || ''));

  const withDeadline = matching.filter((c) =>
    Boolean(normaliseDay(c.disciplinaryAction?.deadline))
  );

  return {
    columns: [
      { key: 'caseId', label: 'Case' },
      { key: 'student', label: 'Student' },
      { key: 'usn', label: 'USN' },
      { key: 'action', label: 'Action' },
      { key: 'assignedBy', label: 'Assigned by' },
      { key: 'assignedOn', label: 'Assigned on' },
      { key: 'deadline', label: 'Deadline' },
      { key: 'compliance', label: 'Compliance' },
      { key: 'caseStatus', label: 'Case status' },
    ],
    rows: matching.map((c) => ({
      caseId: c.id,
      student: studentName(c),
      usn: studentUsn(c) || '—',
      action: c.disciplinaryAction?.actionTypeName || '—',
      assignedBy: c.disciplinaryAction?.assignedBy || '—',
      assignedOn: actionDay(c) || '—',
      deadline: normaliseDay(c.disciplinaryAction?.deadline) || '—',
      compliance: complianceState(c, today),
      caseStatus: statusLabel(c.status),
    })),
    summary: [
      { label: 'Actions issued', value: matching.length },
      { label: 'With a deadline', value: withDeadline.length },
      {
        label: 'Overdue',
        value: matching.filter((c) => isActionOverdue(c, now)).length,
      },
      {
        label: 'No deadline recorded',
        value: matching.filter((c) => !normaliseDay(c.disciplinaryAction?.deadline)).length,
      },
    ],
    emptyTitle: 'No disciplinary actions in this period',
    emptyBody:
      'Actions appear here once the Discipline Committee records a decision. An action is only overdue when a compliance deadline was captured with it.',
  };
}

// ── 9. Parent meeting outcomes ──────────────────────────────────────────

function buildParentMeetingOutcomes(
  data: ReportData,
  period: ReportPeriod,
  now: Date
): ReportResult {
  const matching = data.meetings
    .filter((m) => matchesPeriod(m.meetingDate || m.dateContacted || m.createdAt, period, now))
    .sort((a, b) =>
      (normaliseDay(b.meetingDate) || normaliseDay(b.dateContacted) || '')
        .localeCompare(normaliseDay(a.meetingDate) || normaliseDay(a.dateContacted) || '')
    );

  const summary = summariseParentMeetings(matching, now);

  return {
    columns: [
      { key: 'student', label: 'Student' },
      { key: 'usn', label: 'USN' },
      { key: 'parent', label: 'Parent' },
      { key: 'caseId', label: 'Case' },
      { key: 'contacted', label: 'Contacted' },
      { key: 'meeting', label: 'Meeting' },
      { key: 'attendance', label: 'Attendance' },
      { key: 'followUp', label: 'Follow-up' },
      { key: 'followUpState', label: 'Follow-up state' },
    ],
    rows: matching.map((m) => ({
      student: m.studentName?.trim() || 'Unknown student',
      usn: m.studentUsn?.trim() || '—',
      parent: m.parentName?.trim() || '—',
      caseId: m.caseId || '—',
      contacted: normaliseDay(m.dateContacted) || '—',
      meeting: normaliseDay(m.meetingDate) || '—',
      attendance: m.parentAttended === true ? 'Attended' : 'Not attended',
      followUp: normaliseDay(m.followUpDate) || '—',
      followUpState: isMeetingFollowUpDue(m, now)
        ? 'Due'
        : normaliseDay(m.followUpDate)
          ? 'Scheduled'
          : '—',
    })),
    summary: [
      { label: 'Meeting records', value: summary.total },
      { label: 'Parent attended', value: summary.attended },
      { label: 'Still pending', value: summary.pending },
      { label: 'Follow-ups due', value: summary.followUpDue },
    ],
    emptyTitle: 'No parent meetings in this period',
    emptyBody:
      'Parent meetings appear here once they are recorded. A record with no attendance marked counts as pending, not attended.',
  };
}

// ── 10. Counselling sessions ────────────────────────────────────────────

function buildCounsellingSessions(
  data: ReportData,
  period: ReportPeriod,
  now: Date
): ReportResult {
  const matching = data.counselling
    .filter((r) => matchesPeriod(r.counsellingDate || r.createdAt, period, now))
    .sort((a, b) =>
      (normaliseDay(b.counsellingDate) || '').localeCompare(normaliseDay(a.counsellingDate) || '')
    );

  const ongoing = matching.filter((r) => r.status === 'ONGOING');
  const completed = matching.filter((r) => r.status === 'COMPLETED');

  return {
    columns: [
      { key: 'student', label: 'Student' },
      { key: 'usn', label: 'USN' },
      { key: 'counsellor', label: 'Counsellor' },
      { key: 'sessionDate', label: 'Session date' },
      { key: 'reason', label: 'Reason', truncate: true },
      { key: 'caseId', label: 'Case' },
      { key: 'status', label: 'Status' },
      { key: 'followUp', label: 'Follow-up' },
      { key: 'followUpState', label: 'Follow-up state' },
    ],
    rows: matching.map((r) => ({
      student: r.studentName?.trim() || 'Unknown student',
      usn: r.studentUsn?.trim() || '—',
      counsellor: r.counsellor?.trim() || '—',
      sessionDate: normaliseDay(r.counsellingDate) || '—',
      reason: r.reason?.trim() || '—',
      caseId: r.caseId || '—',
      status: r.status === 'COMPLETED' ? 'Completed' : 'Ongoing',
      followUp: normaliseDay(r.followUpDate) || '—',
      followUpState: isCounsellingFollowUpDue(r, now)
        ? 'Due'
        : normaliseDay(r.followUpDate)
          ? 'Scheduled'
          : '—',
    })),
    summary: [
      { label: 'Sessions', value: matching.length },
      { label: 'Ongoing', value: ongoing.length },
      { label: 'Completed', value: completed.length },
      { label: 'Follow-ups due', value: matching.filter((r) => isCounsellingFollowUpDue(r, now)).length },
    ],
    emptyTitle: 'No counselling sessions in this period',
    emptyBody:
      'Sessions appear here once they are recorded by the counsellor. Completed sessions do not count as follow-ups due.',
  };
}

// ── Report catalogue ────────────────────────────────────────────────────

export const REPORTS: ReportDefinition[] = [
  {
    id: 'case-register',
    name: 'Case Register',
    description:
      'Every disciplinary case, with its severity, stage and any recorded disciplinary action.',
    supportsPeriod: true,
    dateBasis: 'Filtered by incident date',
    build: buildCaseRegister,
  },
  {
    id: 'department-workload',
    name: 'Department Workload',
    description:
      'Open cases by department, including review load, serious cases and overdue follow-ups.',
    supportsPeriod: false,
    dateBasis: 'Snapshot of currently open cases',
    build: buildDepartmentWorkload,
  },
  {
    id: 'overdue-follow-ups',
    name: 'Overdue Follow-ups',
    description:
      'Disciplinary actions whose compliance deadline has passed without completion being recorded.',
    supportsPeriod: false,
    dateBasis: 'Snapshot of recorded action deadlines',
    build: buildOverdueFollowUps,
  },
  {
    id: 'awaiting-student-response',
    name: 'Awaiting Student Response',
    description:
      "Cases that have been forwarded and are waiting on the student's written response.",
    supportsPeriod: false,
    dateBasis: 'Snapshot of cases awaiting a response',
    build: buildAwaitingStudentResponse,
  },
  {
    id: 'repeat-students',
    name: 'Repeat Students',
    description: 'Students with more than one case in the selected period.',
    supportsPeriod: true,
    dateBasis: 'Filtered by incident date',
    build: buildRepeatStudents,
  },
  {
    id: 'incidents-by-category',
    name: 'Incidents by Category',
    description: "Case volume by violation category, with each category's share of the period.",
    supportsPeriod: true,
    dateBasis: 'Filtered by incident date',
    build: buildIncidentsByCategory,
  },
  {
    id: 'incidents-by-severity',
    name: 'Incidents by Severity',
    description: 'Case volume by severity, showing every level for comparison.',
    supportsPeriod: true,
    dateBasis: 'Filtered by incident date',
    build: buildIncidentsBySeverity,
  },
  {
    id: 'disciplinary-actions',
    name: 'Disciplinary Actions Issued',
    description: 'Actions recorded by the Discipline Committee, with their compliance state.',
    supportsPeriod: true,
    dateBasis: 'Filtered by the date the action was assigned',
    build: buildDisciplinaryActions,
  },
  {
    id: 'parent-meetings',
    name: 'Parent Meeting Outcomes',
    description: 'Parent contact and attendance, with follow-up dates and the linked case.',
    supportsPeriod: true,
    dateBasis: 'Filtered by meeting date, or the date contact was recorded',
    build: buildParentMeetingOutcomes,
  },
  {
    id: 'counselling-sessions',
    name: 'Counselling Sessions',
    description: 'Counselling sessions, their outcome and any linked case.',
    supportsPeriod: true,
    dateBasis: 'Filtered by counselling date',
    build: buildCounsellingSessions,
  },
];

export function findReport(id: string | undefined): ReportDefinition | undefined {
  return REPORTS.find((report) => report.id === id);
}

export function buildReport(
  id: ReportId,
  data: ReportData,
  period: ReportPeriod = 'ALL',
  now: Date = new Date()
): ReportResult {
  const definition = findReport(id);
  if (!definition) {
    throw new Error(`Unknown report: ${id}`);
  }
  return definition.build(data, definition.supportsPeriod ? period : 'ALL', now);
}

/** The export contains exactly the rows and columns shown on screen. */
export function buildReportCsv(result: ReportResult): string {
  return buildCsv(
    result.columns.map((column) => column.label),
    result.rows.map((row) => result.columns.map((column) => row[column.key] ?? ''))
  );
}
