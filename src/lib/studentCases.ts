import { Case, CaseStatus } from '../types';
import { isActionOverdue } from './disciplineActions';

/**
 * Student-specific case logic.
 *
 * Single source of truth for how the Student role classifies a case, used by
 * the Student Dashboard, My Cases and the case detail view so every student
 * screen counts and labels the same case the same way. Mirrors the definitions
 * used by staff screens; nothing here is inferred beyond what a record stores.
 */

// A case is closed once the lifecycle concludes for the student.
const CLOSED_STATUSES: CaseStatus[] = ['RESOLVED', 'REJECTED', 'WITHDRAWN'];

// "Under review" means the case has actually entered institutional review.
// REPORTED (awaiting HOD intake) and AWAITING_STUDENT_RESPONSE (awaiting the
// student) are open, but they are not under review.
const UNDER_REVIEW_STATUSES: CaseStatus[] = ['HOD_REVIEW', 'STUDENT_RESPONSE_SUBMITTED', 'COMMITTEE_REVIEW'];

export const isOpenCase = (c: Case) => !CLOSED_STATUSES.includes(c.status);
export const isResolvedCase = (c: Case) => c.status === 'RESOLVED';
const isUnderReviewCase = (c: Case) => UNDER_REVIEW_STATUSES.includes(c.status);

/**
 * A genuine student action: the workflow has explicitly moved the case to
 * AWAITING_STUDENT_RESPONSE and no explanation has been submitted yet.
 * An open case is not by itself an action, and a submitted response is never
 * shown as pending again.
 */
export const isResponseRequested = (c: Case) =>
  c.status === 'AWAITING_STUDENT_RESPONSE' && !c.studentResponse;

/** Neutral, non-judgemental status wording for students. */
export function caseStatusLabel(status: CaseStatus): string {
  switch (status) {
    case 'REPORTED':
      return 'Reported — awaiting HOD review';
    case 'HOD_REVIEW':
      return 'Under HOD review';
    case 'AWAITING_STUDENT_RESPONSE':
      return 'Response requested from you';
    case 'STUDENT_RESPONSE_SUBMITTED':
      return 'Response submitted — awaiting committee';
    case 'COMMITTEE_REVIEW':
      return 'Under discipline committee review';
    case 'ACTION_ASSIGNED':
      return 'Decision recorded — action pending';
    case 'RESOLVED':
      return 'Resolved';
    case 'REJECTED':
      return 'Closed — not taken forward';
    case 'WITHDRAWN':
      return 'Withdrawn';
  }
}

/** Short badge label (case statuses are long-form elsewhere). */
export function caseStatusShortLabel(status: CaseStatus): string {
  switch (status) {
    case 'REPORTED':
      return 'REPORTED';
    case 'HOD_REVIEW':
      return 'HOD REVIEW';
    case 'AWAITING_STUDENT_RESPONSE':
      return 'RESPONSE NEEDED';
    case 'STUDENT_RESPONSE_SUBMITTED':
      return 'RESPONSE SUBMITTED';
    case 'COMMITTEE_REVIEW':
      return 'COMMITTEE REVIEW';
    case 'ACTION_ASSIGNED':
      return 'ACTION PENDING';
    case 'RESOLVED':
      return 'RESOLVED';
    case 'REJECTED':
      return 'CLOSED';
    case 'WITHDRAWN':
      return 'WITHDRAWN';
  }
}

/** What the student can expect next, derived from the real workflow state. */
export function nextStepText(c: Case): string {
  switch (c.status) {
    case 'REPORTED':
    case 'HOD_REVIEW':
      return 'The Head of Department is reviewing this report. No action is needed from you at this stage.';
    case 'AWAITING_STUDENT_RESPONSE':
      return c.studentResponse
        ? 'Your explanation has been recorded and forwarded for review.'
        : 'A written explanation has been requested from you. Submit it using the form on this page.';
    case 'STUDENT_RESPONSE_SUBMITTED':
      return 'Your explanation is with the Discipline Committee. No action is needed from you.';
    case 'COMMITTEE_REVIEW':
      return 'The Discipline Committee is reviewing the case. No action is needed from you.';
    case 'ACTION_ASSIGNED':
      return 'A decision has been recorded and is shown below. No action is required from you here.';
    case 'RESOLVED':
      return 'This case is closed. The recorded decision is shown below.';
    case 'REJECTED':
      return 'This case was closed and not taken forward. No further action is required.';
    case 'WITHDRAWN':
      return 'This case was withdrawn. No further action is required.';
    default:
      return '';
  }
}

export type StudentCaseFilter = 'all' | 'active' | 'awaiting' | 'review' | 'resolved';

export const STUDENT_CASE_FILTERS: { id: StudentCaseFilter; label: string }[] = [
  { id: 'all', label: 'All Cases' },
  { id: 'active', label: 'Active' },
  { id: 'awaiting', label: 'Awaiting My Response' },
  { id: 'review', label: 'Under Review' },
  { id: 'resolved', label: 'Resolved' },
];

export function matchesStudentFilter(c: Case, filter: StudentCaseFilter): boolean {
  switch (filter) {
    case 'active':
      return isOpenCase(c);
    case 'awaiting':
      return isResponseRequested(c);
    case 'review':
      return isUnderReviewCase(c);
    case 'resolved':
      return isResolvedCase(c);
    default:
      return true;
  }
}

/** Filter counts come from the same list the page renders — never a second query. */
export function studentFilterCounts(cases: Case[]): Record<StudentCaseFilter, number> {
  const counts: Record<StudentCaseFilter, number> = {
    all: cases.length,
    active: 0,
    awaiting: 0,
    review: 0,
    resolved: 0,
  };
  for (const c of cases) {
    if (isOpenCase(c)) counts.active += 1;
    if (isResponseRequested(c)) counts.awaiting += 1;
    if (isUnderReviewCase(c)) counts.review += 1;
    if (isResolvedCase(c)) counts.resolved += 1;
  }
  return counts;
}

/**
 * Case progress built ONLY from timestamps the record actually stores.
 * A stage is never marked complete without a real event behind it, and stages
 * the workflow does not timestamp (HOD review, committee review) are not
 * invented — the current status is shown separately instead.
 */
export interface CaseEvent {
  key: string;
  label: string;
  at: string;
}

export function caseEvents(c: Case): CaseEvent[] {
  const events: CaseEvent[] = [{ key: 'reported', label: 'Incident reported', at: c.createdAt }];
  if (c.studentResponse?.submittedAt) {
    events.push({ key: 'response', label: 'Your explanation submitted', at: c.studentResponse.submittedAt });
  }
  if (c.disciplinaryAction?.createdAt) {
    events.push({ key: 'decision', label: 'Decision recorded', at: c.disciplinaryAction.createdAt });
  }
  if (c.resolvedAt) {
    events.push({ key: 'resolved', label: 'Case resolved', at: c.resolvedAt });
  }
  return events;
}

/** Hearing details — only present when the record actually holds them. */
export function hearingOf(c: Case) {
  if (!c.hearingScheduled) return null;
  return {
    when: c.hearingScheduled,
    room: c.hearingRoom,
    officer: c.hearingOfficer,
  };
}

/** Disciplinary-action follow-up — only present when a deadline was recorded. */
export function followUpOf(c: Case) {
  const deadline = c.disciplinaryAction?.deadline;
  if (!deadline) return null;
  return { deadline, overdue: isActionOverdue(c) };
}

export function formatDate(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}