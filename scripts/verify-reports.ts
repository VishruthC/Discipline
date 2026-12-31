/**
 * Verification of the reports module, the parent-meeting summary rules and
 * the recommended action-type plan.
 *
 * Usage: npm run verify:reports
 *
 * Offline — no browser or database. The builders are pure functions over the
 * record shapes stored in Firestore.
 */
import {
  PERIOD_OPTIONS,
  REPORTS,
  ReportData,
  ReportResult,
  buildReport,
  buildReportCsv,
  matchesPeriod,
  periodRange,
} from '../src/lib/reports';
import {
  RECOMMENDED_ACTION_TYPES,
  planRecommendedActionTypes,
} from '../src/lib/recommendedActionTypes';
import {
  isMeetingFollowUpDue,
  isMeetingOverdue,
  isMeetingPending,
  summariseParentMeetings,
} from '../src/lib/parentMeetings';
import { isCounsellingFollowUpDue } from '../src/lib/counselling';
import { actionOverdueDays, isActionOverdue } from '../src/lib/disciplineActions';
import { addDays, daysBetween, normaliseDay, startOfAcademicYear, todayDay } from '../src/lib/dates';
import { Case, CounsellingRecord, ParentMeeting } from '../src/types';

let failures = 0;
let checks = 0;

function check(label: string, actual: unknown, expected: unknown) {
  checks++;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failures++;
    console.log(
      `FAIL  ${label}\n        actual:   ${JSON.stringify(actual)}\n        expected: ${JSON.stringify(expected)}`
    );
  } else {
    console.log(`pass  ${label}`);
  }
}

function section(title: string) {
  console.log(`\n── ${title} ${'─'.repeat(Math.max(0, 54 - title.length))}`);
}

// ── Fixtures ────────────────────────────────────────────────────────────
// A fixed "today" keeps ageing checks stable. These are test fixtures only;
// no fixture is ever written to the database.

const NOW = new Date(2026, 9, 27, 12, 0, 0);

function caseFixture(
  over: Partial<Case> & Pick<Case, 'id' | 'incidentDate'>
): Case {
  return {
    studentId: 'S-1',
    reportedBy: 'F-1',
    categoryId: 'cat-attendance',
    categoryName: 'Attendance',
    severity: 'MINOR',
    status: 'REPORTED',
    description: 'Fixture case',
    createdAt: `${over.incidentDate}T09:00:00.000Z`,
    updatedAt: `${over.incidentDate}T09:00:00.000Z`,
    ...over,
  };
}

function meetingFixture(
  over: Partial<ParentMeeting> & Pick<ParentMeeting, 'id' | 'studentUsn' | 'studentName'>
): ParentMeeting {
  return {
    parentName: 'Parent',
    issue: 'Attendance',
    createdAt: '2026-10-01T09:00:00.000Z',
    updatedAt: '2026-10-01T09:00:00.000Z',
    ...over,
  };
}

function counsellingFixture(
  over: Partial<CounsellingRecord> & Pick<CounsellingRecord, 'id' | 'studentUsn' | 'studentName'>
): CounsellingRecord {
  return {
    counsellor: 'Counsellor',
    counsellingDate: '2026-10-01',
    reason: 'Check-in',
    status: 'ONGOING',
    createdAt: '2026-10-01T09:00:00.000Z',
    updatedAt: '2026-10-01T09:00:00.000Z',
    ...over,
  };
}

const cases: Case[] = [
  caseFixture({
    id: 'C-1',
    incidentDate: '2026-10-10',
    status: 'AWAITING_STUDENT_RESPONSE',
    severity: 'MAJOR',
    department: 'CSE',
    studentName: 'Ananya Rao',
    usn: 'U03ZX24S0001',
    categoryName: 'Attendance',
    updatedAt: '2026-10-12T09:00:00.000Z',
  }),
  caseFixture({
    id: 'C-2',
    incidentDate: '2026-09-01',
    status: 'RESOLVED',
    severity: 'MINOR',
    department: 'CSE',
    studentName: 'Ananya Rao',
    usn: 'U03ZX24S0001',
    categoryName: 'Misconduct',
    updatedAt: '2026-09-10T09:00:00.000Z',
    disciplinaryAction: {
      id: 'A-1',
      caseId: 'C-2',
      actionTypeId: 'warning',
      actionTypeName: 'Warning',
      assignedBy: 'Discipline Committee',
      deadline: '2026-10-01',
      createdAt: '2026-09-10T09:00:00.000Z',
    },
  }),
  caseFixture({
    id: 'C-3',
    incidentDate: '2026-08-15',
    status: 'REPORTED',
    severity: 'CRITICAL',
    department: 'ECE',
    studentName: 'Rahul Menon',
    usn: 'U03ZX24S0002',
    categoryName: 'Uniform',
  }),
  caseFixture({
    id: 'C-4',
    incidentDate: '2025-12-01',
    status: 'RESOLVED',
    severity: 'MODERATE',
    department: 'CSE',
    studentName: 'Ananya Rao',
    usn: 'U03ZX24S0001',
    categoryName: 'Attendance',
    updatedAt: '2025-12-05T09:00:00.000Z',
    disciplinaryAction: {
      id: 'A-2',
      caseId: 'C-4',
      actionTypeId: 'probation',
      actionTypeName: 'Probation',
      assignedBy: 'Discipline Committee',
      createdAt: '2025-12-05T09:00:00.000Z',
    },
  }),
  caseFixture({
    id: 'C-5',
    incidentDate: '2026-10-20',
    status: 'HOD_REVIEW',
    severity: 'MINOR',
    department: 'ECE',
    studentName: 'Meera Iyer',
    usn: 'U03ZX24S0003',
    categoryName: 'Library',
  }),
];

const meetings: ParentMeeting[] = [
  meetingFixture({
    id: 'M-1',
    studentUsn: 'U03ZX24S0001',
    studentName: 'Ananya Rao',
    meetingDate: '2026-10-05',
    dateContacted: '2026-10-01',
    parentAttended: true,
    followUpDate: '2026-10-20',
    caseId: 'C-2',
  }),
  meetingFixture({
    id: 'M-2',
    studentUsn: 'U03ZX24S0001',
    studentName: 'Ananya Rao',
    meetingDate: '2026-10-25',
    caseId: 'C-1',
  }),
  meetingFixture({
    id: 'M-3',
    studentUsn: 'U03ZX24S0003',
    studentName: 'Meera Iyer',
    dateContacted: '2026-10-26',
    followUpDate: '2026-11-01',
  }),
  meetingFixture({
    id: 'M-4',
    studentUsn: 'U03ZX24S0002',
    studentName: 'Rahul Menon',
    meetingDate: '2026-09-30',
    caseId: 'C-3',
  }),
];

const counselling: CounsellingRecord[] = [
  counsellingFixture({
    id: 'R-1',
    studentUsn: 'U03ZX24S0001',
    studentName: 'Ananya Rao',
    counsellingDate: '2026-10-09',
    followUpDate: '2026-10-15',
    caseId: 'C-1',
  }),
  counsellingFixture({
    id: 'R-2',
    studentUsn: 'U03ZX24S0001',
    studentName: 'Ananya Rao',
    counsellingDate: '2026-09-20',
    status: 'COMPLETED',
    followUpDate: '2026-09-30',
  }),
  counsellingFixture({
    id: 'R-3',
    studentUsn: 'U03ZX24S0002',
    studentName: 'Rahul Menon',
    counsellingDate: '2025-11-01',
    followUpDate: '2025-12-01',
  }),
];

const data: ReportData = { cases, meetings, counselling };
const emptyData: ReportData = { cases: [], meetings: [], counselling: [] };

const result = (id: Parameters<typeof buildReport>[0], period: Parameters<typeof buildReport>[2] = 'ALL') =>
  buildReport(id, data, period, NOW);

const rowById = (report: ReportResult, key: string, value: string) =>
  report.rows.find((row) => row[key] === value);

// ── 1. Calendar helpers ─────────────────────────────────────────────────
section('Calendar days');
{
  check('today is a local calendar day', todayDay(NOW), '2026-10-27');
  check('an ISO timestamp keeps its recorded day', normaliseDay('2026-10-27T23:00:00.000Z'), '2026-10-27');
  check('unreadable dates are null', normaliseDay('not a date'), null);
  check('day difference', daysBetween('2026-10-01', '2026-10-27'), 26);
  check('day addition crosses a month', addDays('2026-10-27', -29), '2026-09-28');
  check('academic year starts in June', startOfAcademicYear('2026-10-27'), '2026-06-01');
  check('January belongs to the previous academic year', startOfAcademicYear('2026-02-01'), '2025-06-01');
  check('this month starts on the 1st', periodRange('THIS_MONTH', NOW).start, '2026-10-01');
  check('last 30 days starts 29 days ago', periodRange('LAST_30_DAYS', NOW).start, '2026-09-28');
  check('a period excludes undated records', matchesPeriod(undefined, 'ACADEMIC_YEAR', NOW), false);
  check('all time keeps undated records', matchesPeriod(undefined, 'ALL', NOW), true);
  check('a recent date is inside 30 days', matchesPeriod('2026-10-10', 'LAST_30_DAYS', NOW), true);
  check('an older date is outside 30 days', matchesPeriod('2026-09-01', 'LAST_30_DAYS', NOW), false);
  check('period options cover four choices', PERIOD_OPTIONS.length, 4);
}

// ── 2. Report catalogue ─────────────────────────────────────────────────
section('Report catalogue');
{
  check('exactly ten report views', REPORTS.length, 10);
  check('report ids are unique', new Set(REPORTS.map((r) => r.id)).size, REPORTS.length);
  check('report names are unique', new Set(REPORTS.map((r) => r.name)).size, REPORTS.length);
  check(
    'every report explains itself',
    REPORTS.every((r) => r.description.trim().length > 0 && r.dateBasis.trim().length > 0),
    true
  );

  for (const report of REPORTS) {
    const empty = buildReport(report.id, emptyData, 'ALL', NOW);
    check(`${report.name}: has columns`, empty.columns.length > 0, true);
    check(`${report.name}: no rows on empty data`, empty.rows.length, 0);
    check(`${report.name}: has an empty state`, empty.emptyTitle.length > 0 && empty.emptyBody.length > 0, true);
  }
}

// ── 3. Case register and period filtering ───────────────────────────────
section('Case register');
{
  const all = result('case-register');
  check('all cases appear', all.rows.length, 5);
  check('open cases counted', all.summary[1].value, 3);
  check('resolved cases counted', all.summary[2].value, 2);
  check('major and critical counted', all.summary[3].value, 2);

  check('academic year excludes last December', result('case-register', 'ACADEMIC_YEAR').rows.length, 4);
  check('this month includes only October incidents', result('case-register', 'THIS_MONTH').rows.length, 2);
  check('a status is written in domain language', rowById(all, 'caseId', 'C-1')?.status, 'Awaiting student response');
  check('an action name is shown on the register', rowById(all, 'caseId', 'C-2')?.action, 'Warning');
  check('a case without an action shows a dash', rowById(all, 'caseId', 'C-3')?.action, '—');
}

// ── 4. Department workload ──────────────────────────────────────────────
section('Department workload');
{
  const report = result('department-workload');
  const ece = rowById(report, 'department', 'ECE');
  const cse = rowById(report, 'department', 'CSE');

  check('both departments with open cases appear', report.rows.length, 2);
  check('departments are ordered by open load', report.rows[0].department, 'ECE');
  check('ECE open cases', ece?.open, 2);
  check('ECE cases under review', ece?.underReview, 1);
  check('ECE serious cases', ece?.serious, 1);
  check('CSE has one open case', cse?.open, 1);
  check('a resolved case still carries an overdue action for CSE', cse?.overdue, 1);
  check('oldest open ECE case is 73 days old', ece?.oldestDays, 73);
  check('summary open cases', report.summary[1].value, 3);
  check('summary overdue follow-ups', report.summary[3].value, 1);
  check(
    'a snapshot report ignores the period filter',
    JSON.stringify(buildReport('department-workload', data, 'THIS_MONTH', NOW).rows),
    JSON.stringify(buildReport('department-workload', data, 'ALL', NOW).rows)
  );
}

// ── 5. Overdue follow-ups ───────────────────────────────────────────────
section('Overdue follow-ups');
{
  const report = result('overdue-follow-ups');
  check('one action is past its deadline', report.rows.length, 1);
  check('the overdue case', report.rows[0].caseId, 'C-2');
  check('days overdue', report.rows[0].daysOverdue, 26);
  check('overdue count', report.summary[0].value, 1);
  check('oldest overdue', report.summary[1].value, 26);
  check('an action without a deadline is not overdue', report.rows.some((r) => r.caseId === 'C-4'), false);
}

// ── 6. Awaiting student response ────────────────────────────────────────
section('Awaiting student response');
{
  const report = result('awaiting-student-response');
  check('one case is waiting', report.rows.length, 1);
  check('the waiting case', report.rows[0].caseId, 'C-1');
  check('days waiting', report.rows[0].daysWaiting, 15);
  check('oldest wait', report.summary[1].value, 15);
  check('average wait', report.summary[2].value, 15);
}

// ── 7. Repeat students ──────────────────────────────────────────────────
section('Repeat students');
{
  const all = result('repeat-students');
  check('one student has repeat cases', all.rows.length, 1);
  check('repeat case count', all.rows[0].cases, 3);
  check('repeat open count', all.rows[0].open, 1);
  check('repeat serious count', all.rows[0].serious, 1);
  check('latest incident', all.rows[0].latest, '2026-10-10');
  check('categories are deduplicated and sorted', all.rows[0].categories, 'Attendance; Misconduct');
  check('academic year still detects the repeat', result('repeat-students', 'ACADEMIC_YEAR').rows.length, 1);
}

// ── 8. Incidents by category and severity ───────────────────────────────
section('Distribution reports');
{
  const categories = result('incidents-by-category');
  const attendance = rowById(categories, 'category', 'Attendance');
  check('categories represented', categories.rows.length, 4);
  check('largest category first', categories.rows[0].category, 'Attendance');
  check('largest category total', attendance?.total, 2);
  check('largest category share', attendance?.share, 40);
  check('category summary', categories.summary[1].value, 5);

  const severities = result('incidents-by-severity');
  check('every severity level is listed', severities.rows.length, 4);
  check('critical count', rowById(severities, 'severity', 'Critical')?.total, 1);
  check('minor count', rowById(severities, 'severity', 'Minor')?.total, 2);
  check('minor share', rowById(severities, 'severity', 'Minor')?.share, 40);
  check('major and critical total', severities.summary[1].value, 2);
}

// ── 9. Disciplinary actions ─────────────────────────────────────────────
section('Disciplinary actions');
{
  const all = result('disciplinary-actions');
  check('two actions on record', all.rows.length, 2);
  check('overdue state', rowById(all, 'caseId', 'C-2')?.compliance, 'Overdue by 26 days');
  check('missing deadline state', rowById(all, 'caseId', 'C-4')?.compliance, 'No deadline recorded');
  check('with deadline count', all.summary[1].value, 1);
  check('overdue count', all.summary[2].value, 1);
  check('no deadline count', all.summary[3].value, 1);
  check('academic year excludes the older action', result('disciplinary-actions', 'ACADEMIC_YEAR').rows.length, 1);
}

// ── 10. Parent meetings ─────────────────────────────────────────────────
section('Parent meetings');
{
  const summary = summariseParentMeetings(meetings, NOW);
  check('total meeting records', summary.total, 4);
  check('attended meetings', summary.attended, 1);
  check('pending meetings', summary.pending, 3);
  check('scheduled meetings', summary.scheduled, 3);
  check('past-dated pending meetings are overdue', summary.overdue, 2);
  check('follow-ups due', summary.followUpDue, 1);

  check('a meeting without attendance is pending', isMeetingPending(meetings[1]), true);
  check('an attended meeting is not pending', isMeetingPending(meetings[0]), false);
  check('a past pending meeting is overdue', isMeetingOverdue(meetings[3], NOW), true);
  check('a future follow-up is not due', isMeetingFollowUpDue(meetings[2], NOW), false);

  const report = result('parent-meetings');
  check('all meeting rows', report.rows.length, 4);
  check('attendance state', rowById(report, 'caseId', 'C-2')?.attendance, 'Attended');
  check('pending attendance state', rowById(report, 'caseId', 'C-1')?.attendance, 'Not attended');
  check('follow-up due state', rowById(report, 'caseId', 'C-2')?.followUpState, 'Due');
  check('follow-up scheduled state', rowById(report, 'caseId', '—')?.followUpState, 'Scheduled');
  check('meeting summary pending', report.summary[2].value, 3);
  check('this month includes a contact-only record', result('parent-meetings', 'THIS_MONTH').rows.length, 3);
}

// ── 11. Counselling sessions ────────────────────────────────────────────
section('Counselling sessions');
{
  check('a completed session has no follow-up due', isCounsellingFollowUpDue(counselling[1], NOW), false);
  check('an ongoing session with a past date is due', isCounsellingFollowUpDue(counselling[2], NOW), true);

  const report = result('counselling-sessions');
  check('all sessions', report.rows.length, 3);
  check('ongoing sessions', report.summary[1].value, 2);
  check('completed sessions', report.summary[2].value, 1);
  check('follow-ups due', report.summary[3].value, 2);
  check('linked case appears', rowById(report, 'caseId', 'C-1')?.caseId, 'C-1');
  check('academic year count', result('counselling-sessions', 'ACADEMIC_YEAR').rows.length, 2);
}

// ── 12. CSV export ──────────────────────────────────────────────────────
section('CSV export');
{
  const register = result('case-register', 'ACADEMIC_YEAR');
  const csv = buildReportCsv(register);
  check('one header line plus one line per row', csv.split('\r\n').length, register.rows.length + 1);
  check('headers match the visible columns', csv.split('\r\n')[0].startsWith('"Case","Student","USN"'), true);
  check('data rows are present', csv.includes('"C-1"'), true);

  const handcrafted: ReportResult = {
    columns: [
      { key: 'name', label: 'Name' },
      { key: 'note', label: 'Note' },
    ],
    rows: [{ name: 'Rao, A', note: 'said "hi"' }],
    summary: [],
    emptyTitle: '',
    emptyBody: '',
  };
  check('commas and quotes stay escaped', buildReportCsv(handcrafted), '"Name","Note"\r\n"Rao, A","said ""hi"""');
}

// ── 13. Pure builders ───────────────────────────────────────────────────
section('Builder purity');
{
  const before = JSON.stringify(data);
  for (const report of REPORTS) {
    buildReport(report.id, data, 'ALL', NOW);
  }
  check('report building does not mutate its source records', JSON.stringify(data), before);
}

// ── 14. Action compliance rule ──────────────────────────────────────────
section('Action compliance rule');
{
  const overdue = caseFixture({
    id: 'C-OVERDUE',
    incidentDate: '2026-09-01',
    disciplinaryAction: {
      id: 'A-X',
      caseId: 'C-OVERDUE',
      actionTypeId: 'warning',
      actionTypeName: 'Warning',
      assignedBy: 'Discipline Committee',
      deadline: '2026-10-01',
      createdAt: '2026-09-10T09:00:00.000Z',
    },
  });
  const dueToday = caseFixture({
    id: 'C-TODAY',
    incidentDate: '2026-09-01',
    disciplinaryAction: {
      ...overdue.disciplinaryAction!,
      id: 'A-Y',
      caseId: 'C-TODAY',
      deadline: '2026-10-27',
    },
  });
  const completed = caseFixture({
    id: 'C-DONE',
    incidentDate: '2026-09-01',
    disciplinaryAction: {
      ...overdue.disciplinaryAction!,
      id: 'A-Z',
      caseId: 'C-DONE',
      completedAt: '2026-10-02T09:00:00.000Z',
    },
  });

  check('a passed deadline is overdue', isActionOverdue(overdue, NOW), true);
  check('overdue days are whole calendar days', actionOverdueDays(overdue, NOW), 26);
  check('the deadline day itself is not overdue', isActionOverdue(dueToday, NOW), false);
  check('recorded completion clears overdue', isActionOverdue(completed, NOW), false);
  check('an action with no deadline is never overdue', isActionOverdue(cases[2], NOW), false);
}

// ── 15. Recommended action types ────────────────────────────────────────
section('Recommended action types');
{
  check('the recommended set contains ten types', RECOMMENDED_ACTION_TYPES.length, 10);
  check('ids are unique', new Set(RECOMMENDED_ACTION_TYPES.map((a) => a.id)).size, 10);
  check('an empty catalogue plans all ten', planRecommendedActionTypes([]).toCreate.length, 10);
  check(
    'an existing id is skipped',
    planRecommendedActionTypes([{ id: 'warning', name: 'Warning' }]).toCreate.length,
    9
  );
  check(
    'an existing name at another id is skipped',
    planRecommendedActionTypes([{ id: 'custom-1', name: ' written warning ' }]).toCreate.length,
    9
  );
  check(
    'a complete catalogue plans nothing',
    planRecommendedActionTypes(RECOMMENDED_ACTION_TYPES).toCreate.length,
    0
  );
  check(
    'existing entries report how many were checked',
    planRecommendedActionTypes(RECOMMENDED_ACTION_TYPES).skipCount,
    10
  );
}

console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'} — ${checks - failures}/${checks} checks passed.`);
process.exit(failures === 0 ? 0 : 1);
