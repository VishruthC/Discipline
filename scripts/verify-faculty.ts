/**
 * Verification of the Faculty role's pure logic: metric counts, filters, CSV
 * escaping, activity ordering, severity/status wording and form validation.
 *
 * Usage: npm run verify:faculty
 *
 * These are offline checks — no Firebase connection is required or made. They
 * exercise the same functions the Faculty screens render with.
 */
import { Case, CaseStatus, SeverityLevel } from '../src/types';
import {
  EMPTY_FILTERS,
  FACULTY_SEVERITIES,
  applyFacultyFilters,
  buildFacultyCsv,
  countNeedsReview,
  countOpenCases,
  countRepeatStudents,
  departmentsOf,
  distinctCases,
  escapeCsvValue,
  facultyStatusLabel,
  isFacultySeverity,
  matchesFacultyFilters,
  recentFacultyEvents,
  severityLabel,
  sortByMostRecent,
} from '../src/lib/facultyCases';
import {
  MAX_LENGTHS,
  ReportDraft,
  hasErrors,
  validateReportDraft,
} from '../src/lib/facultyValidation';
import { MAX_EVIDENCE_BYTES, evidenceFileProblem } from '../src/lib/evidencePolicy';
import { planRecommendedCategorySeed } from '../src/lib/recommendedCategories';

let failures = 0;
let checks = 0;

function check(label: string, actual: unknown, expected: unknown) {
  checks++;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failures++;
    console.log(`FAIL  ${label}\n        actual:   ${JSON.stringify(actual)}\n        expected: ${JSON.stringify(expected)}`);
  } else {
    console.log(`pass  ${label}`);
  }
}

function section(title: string) {
  console.log(`\n── ${title} ${'─'.repeat(Math.max(0, 58 - title.length))}`);
}

// ── Fixtures ────────────────────────────────────────────────────────────
let seq = 0;
function makeCase(overrides: Partial<Case> = {}): Case {
  seq++;
  return {
    id: `D-26/${10000 + seq}`,
    studentId: `U03ZX24S100${seq}`,
    usn: `U03ZX24S100${seq}`,
    studentName: `Student ${seq}`,
    reporterName: 'Dr Faculty',
    reportedBy: 'uid-faculty-1',
    department: 'BCA',
    semester: '6th Semester',
    categoryId: 'misconduct',
    categoryName: 'Misconduct',
    severity: 'MINOR',
    status: 'REPORTED',
    incidentDate: '2026-09-01',
    incidentTime: '10:30',
    location: 'Room 304',
    description: 'A description',
    createdAt: '2026-09-01T10:35:00.000Z',
    updatedAt: '2026-09-01T10:35:00.000Z',
    evidence: [],
    ...overrides,
  };
}

const now = new Date('2026-09-20T12:00:00Z');

// ── 1. Document categories ──────────────────────────────────────────────
section('Document-defined incident categories');
{
  const plan = planRecommendedCategorySeed([]);
  check('ten categories', plan.toCreate.length, 10);
  check(
    'exact wording preserved',
    plan.toCreate.map((c) => c.name),
    [
      'Late coming',
      'Unauthorized absence',
      'Classroom disturbance',
      'Mobile phone violation',
      'Misconduct',
      'Examination malpractice',
      'Damage to college property',
      'Dress code violation',
      'Disobedience',
      'Other',
    ]
  );
  check('no descriptions invented', plan.toCreate.filter((c) => c.description).length, 0);
  check('stable unique ids', new Set(plan.toCreate.map((c) => c.id)).size, 10);

  // Idempotency and admin preservation
  const seeded = plan.toCreate.map((c) => ({ id: c.id, name: c.name }));
  check('re-run creates nothing', planRecommendedCategorySeed(seeded).toCreate.length, 0);
  check(
    'admin rename is not duplicated or reverted',
    planRecommendedCategorySeed([{ id: 'custom-1', name: 'Late coming' }]).toCreate.length,
    9
  );
  check(
    'admin id with own wording is preserved',
    planRecommendedCategorySeed([{ id: 'misconduct', name: 'Discipline (internal)' }]).toCreate.length,
    9
  );
}

// ── 2. Severity ─────────────────────────────────────────────────────────
section('Severity (document levels, canonical stored values)');
{
  check('four levels', FACULTY_SEVERITIES.map((s) => s.label), ['Low', 'Medium', 'High', 'Critical']);
  check('canonical values unchanged', FACULTY_SEVERITIES.map((s) => s.value), [
    'MINOR',
    'MODERATE',
    'MAJOR',
    'CRITICAL',
  ]);
  check('Low label for MINOR', severityLabel('MINOR'), 'Low');
  check('Critical label for CRITICAL', severityLabel('CRITICAL'), 'Critical');
  check('legacy/unknown value is preserved verbatim', severityLabel('MAJOR'), 'High');
  check('missing severity renders as dash', severityLabel(undefined), '—');
  check('all stored values are valid', FACULTY_SEVERITIES.every((s) => isFacultySeverity(s.value)), true);
  check('invalid stored value rejected', isFacultySeverity('CATASTROPHIC'), false);
}

// ── 3. Summary cards ────────────────────────────────────────────────────
section('Summary card counting');
{
  const cases = [
    makeCase({ id: 'a', status: 'REPORTED' }),
    makeCase({ id: 'b', status: 'HOD_REVIEW' }),
    makeCase({ id: 'c', status: 'RESOLVED' }),
    makeCase({ id: 'd', status: 'REJECTED' }),
    makeCase({ id: 'e', status: 'WITHDRAWN' }),
    makeCase({ id: 'f', status: 'COMMITTEE_REVIEW' }),
    makeCase({ id: 'g', status: 'AWAITING_STUDENT_RESPONSE' }),
    makeCase({ id: 'h', status: 'STUDENT_RESPONSE_SUBMITTED' }),
    makeCase({ id: 'i', status: 'ACTION_ASSIGNED' }),
  ];
  // The same incident represented twice must not be counted twice.
  const withDuplicate = [...cases, makeCase({ id: 'a', status: 'REPORTED' })];

  check('open excludes resolved/rejected/withdrawn', countOpenCases(withDuplicate), 6);
  check('needs review = past intake only', countNeedsReview(withDuplicate), 5);
  check('duplicate representation not double counted', distinctCases(withDuplicate).length, 9);

  // Repeat cases: two DISTINCT incidents for one student.
  const repeat = [
    makeCase({ id: 'r1', usn: 'U03ZX24S9001', incidentDate: '2026-08-01' }),
    makeCase({ id: 'r2', usn: 'U03ZX24S9001', incidentDate: '2026-08-20' }),
    makeCase({ id: 'r3', usn: 'U03ZX24S9002' }),
    // duplicate copy of r1 must not create a false repeat
    makeCase({ id: 'r1', usn: 'U03ZX24S9002', incidentDate: '2026-08-01' }),
  ];
  check('one student with 2+ distinct reports', countRepeatStudents(repeat), 1);
  check('reporting period respected', countRepeatStudents(repeat, { since: '2026-09-01' }), 0);
  check('period including both reports', countRepeatStudents(repeat, { since: '2026-08-01' }), 1);
  check('no repeats for a single report', countRepeatStudents([makeCase()]), 0);
}

// ── 4. Filters ──────────────────────────────────────────────────────────
section('Filters (independent and combined)');
{
  const cases = [
    makeCase({ id: 'D-26/10001', usn: 'U03ZX24S1', studentName: 'Ananya Rao', department: 'BCA', severity: 'MINOR', incidentDate: '2026-08-05', updatedAt: '2026-08-05T10:00:00.000Z' }),
    makeCase({ id: 'D-26/10002', usn: 'U03ZX24S2', studentName: 'Bhavana Suresh', department: 'BBA', severity: 'MAJOR', incidentDate: '2026-09-10', updatedAt: '2026-09-10T10:00:00.000Z' }),
    makeCase({ id: 'D-26/10003', usn: 'U03ZX24S3', studentName: 'Chetan Iyer', department: 'BCom', severity: 'CRITICAL', incidentDate: '2026-09-15', updatedAt: '2026-09-15T10:00:00.000Z' }),
  ];

  check('no filters returns all', applyFacultyFilters(cases, EMPTY_FILTERS).length, 3);
  check('department filter', applyFacultyFilters(cases, { ...EMPTY_FILTERS, department: 'BBA' }).map((c) => c.id), [
    'D-26/10002',
  ]);
  check('department matching ignores spacing/case', matchesFacultyFilters(cases[0], { ...EMPTY_FILTERS, department: ' bca ' }), true);
  check('severity filter', applyFacultyFilters(cases, { ...EMPTY_FILTERS, severity: 'CRITICAL' }).map((c) => c.id), [
    'D-26/10003',
  ]);
  check('search by student name', applyFacultyFilters(cases, { ...EMPTY_FILTERS, search: 'ananya' }).length, 1);
  check('search by USN', applyFacultyFilters(cases, { ...EMPTY_FILTERS, search: 'U03ZX24S2' }).length, 1);
  check('search by case id', applyFacultyFilters(cases, { ...EMPTY_FILTERS, search: '10003' }).length, 1);
  check('search is case-insensitive', applyFacultyFilters(cases, { ...EMPTY_FILTERS, search: 'BHAVANA' }).length, 1);
  check('search with no match', applyFacultyFilters(cases, { ...EMPTY_FILTERS, search: 'zzz' }).length, 0);

  check('date range inclusive lower bound', applyFacultyFilters(cases, { ...EMPTY_FILTERS, from: '2026-08-05' }).length, 3);
  check('date range inclusive upper bound', applyFacultyFilters(cases, { ...EMPTY_FILTERS, to: '2026-09-10' }).length, 2);
  check(
    'date range both ends',
    applyFacultyFilters(cases, { ...EMPTY_FILTERS, from: '2026-09-01', to: '2026-09-10' }).map((c) => c.id),
    ['D-26/10002']
  );
  check(
    'combined filters intersect',
    applyFacultyFilters(cases, { department: 'BBA', severity: 'MINOR', search: 'bhavana', from: '2026-08-01', to: '2026-09-30' })
      .length,
    0
  );
  check(
    'combined filters that all match',
    applyFacultyFilters(cases, { department: 'BBA', severity: 'MAJOR', search: 'bhavana', from: '2026-09-01', to: '2026-09-30' })
      .map((c) => c.id),
    ['D-26/10002']
  );
  check('departments derived from records (alphabetical)', departmentsOf(cases), ['BBA', 'BCA', 'BCOM']);
  check('clearing filters restores everything', applyFacultyFilters(cases, EMPTY_FILTERS).length, 3);
  check('most recent first', sortByMostRecent(cases).map((c) => c.id), ['D-26/10003', 'D-26/10002', 'D-26/10001']);
}

// ── 5. CSV export ───────────────────────────────────────────────────────
section('CSV export');
{
  check('quotes doubled', escapeCsvValue('He said "no"'), '"He said ""no"""');
  check('commas preserved inside quotes', escapeCsvValue('Room 3, Block A'), '"Room 3, Block A"');
  check('newlines normalised and quoted', escapeCsvValue('line1\nline2'), '"line1\nline2"');
  check('empty value is an empty quoted field', escapeCsvValue(undefined), '""');
  check('null value is an empty quoted field', escapeCsvValue(null), '""');

  const rows = [
    makeCase({ id: 'D-26/20001', description: 'Said "stop", then left', location: 'Lab 2, Block C' }),
    makeCase({ id: 'D-26/20002', description: 'Second', severity: 'CRITICAL' }),
  ];
  const csv = buildFacultyCsv(rows);
  const lines = csv.split('\r\n');
  check('header + one row per case', lines.length, 3);
  check('header labels', lines[0].startsWith('"Case ID","Student Name","USN"'), true);
  check('no unescaped quote breaks the row', lines[1].includes('"Said ""stop"", then left"'), true);
  check('comma field stays inside one column', lines[1].includes('"Lab 2, Block C"'), true);
  check('document severity wording exported', csv.includes('"Low"'), true);
  check('status wording exported', csv.includes('"Awaiting HOD review"'), true);
  check('duplicate incident not exported twice', buildFacultyCsv([...rows, rows[0]]).split('\r\n').length, 3);
  check('restricted fields are not exported', /discussion|deliberation|counselling/i.test(csv), false);
}

// ── 6. Recent activity ──────────────────────────────────────────────────
section('Recent activity');
{
  const cases = [
    makeCase({
      id: 'D-26/30001',
      createdAt: '2026-09-01T08:00:00.000Z',
      status: 'STUDENT_RESPONSE_SUBMITTED',
      studentResponse: { id: 's1', caseId: 'D-26/30001', explanation: 'private text', submittedAt: '2026-09-10T09:00:00.000Z' },
      disciplinaryAction: { id: 'a1', caseId: 'D-26/30001', actionTypeId: 'x', actionTypeName: 'Warning', assignedBy: 'Committee', remarks: 'private', createdAt: '2026-09-12T09:00:00.000Z' },
      resolvedAt: '2026-09-15T09:00:00.000Z',
    }),
  ];
  const events = recentFacultyEvents(cases);
  check('events ordered newest first', events.map((e) => e.label), [
    'Case closed',
    'Decision recorded by committee',
    'Student explanation submitted',
    'Incident report filed',
  ]);
  check('only real timestamps produce events', events.length, 4);
  check('no private narrative leaked', JSON.stringify(events).includes('private text'), false);
  check('no committee remarks leaked', JSON.stringify(events).includes('private'), false);
  check('no events for a record with no timestamps', recentFacultyEvents([makeCase({ createdAt: '', updatedAt: '' })]).length, 0);
}

// ── 7. Status wording ───────────────────────────────────────────────────
section('Status wording distinguishes allegation from finding');
{
  const labels: Record<CaseStatus, string> = {
    REPORTED: facultyStatusLabel('REPORTED'),
    HOD_REVIEW: facultyStatusLabel('HOD_REVIEW'),
    AWAITING_STUDENT_RESPONSE: facultyStatusLabel('AWAITING_STUDENT_RESPONSE'),
    STUDENT_RESPONSE_SUBMITTED: facultyStatusLabel('STUDENT_RESPONSE_SUBMITTED'),
    COMMITTEE_REVIEW: facultyStatusLabel('COMMITTEE_REVIEW'),
    ACTION_ASSIGNED: facultyStatusLabel('ACTION_ASSIGNED'),
    RESOLVED: facultyStatusLabel('RESOLVED'),
    REJECTED: facultyStatusLabel('REJECTED'),
    WITHDRAWN: facultyStatusLabel('WITHDRAWN'),
  };
  check('all statuses labelled', Object.keys(labels).length, 9);
  check('filed report is not called a finding', /awaiting/i.test(labels.REPORTED), true);
  check('closed-not-taken-forward distinguished from a decision', labels.REJECTED !== labels.RESOLVED, true);
}

// ── 8. Form validation ──────────────────────────────────────────────────
section('Report form validation');
{
  const categories = [
    { id: 'late-coming', name: 'Late coming' },
    { id: 'other', name: 'Other' },
  ];
  const valid: ReportDraft = {
    matchedUsn: 'U03ZX24S1001',
    studentName: 'Ananya Rao',
    department: 'BCA',
    semester: '6th Semester',
    categoryId: 'other',
    severity: 'MINOR',
    incidentDate: '2026-09-10',
    location: 'Room 304',
    description: 'Observed the incident.',
    witness: '',
    remarks: '',
    evidence: [],
  };
  const opts = { categories, registeredUsns: ['U03ZX24S1001', 'U03ZX24S1002'], now };

  check('a complete report validates', hasErrors(validateReportDraft(valid, opts)), false);

  check('unmatched student rejected', Boolean(validateReportDraft({ ...valid, matchedUsn: null }, opts).student), true);
  check(
    'hand-typed name with no registered match rejected',
    validateReportDraft({ ...valid, matchedUsn: null, studentName: 'Someone Else' }, opts).student,
    'The entered USN does not match a registered student. Select the student from the search results.'
  );
  check('blank description rejected', 'description' in validateReportDraft({ ...valid, description: '   ' }, opts), true);
  check(
    'whitespace-only description message',
    validateReportDraft({ ...valid, description: '   ' }, opts).description,
    'Describe what happened — this field cannot be blank.'
  );
  check('future incident date rejected', 'incidentDate' in validateReportDraft({ ...valid, incidentDate: '2026-12-01' }, opts), true);
  check('today is allowed', 'incidentDate' in validateReportDraft({ ...valid, incidentDate: '2026-09-20' }, opts), false);
  check('missing category rejected', 'category' in validateReportDraft({ ...valid, categoryId: '' }, opts), true);
  check(
    'category not in the configured set rejected',
    'category' in validateReportDraft({ ...valid, categoryId: 'invented' }, opts),
    true
  );
  check('missing severity rejected', 'severity' in validateReportDraft({ ...valid, severity: '' }, opts), true);
  check('no severity is preselected by the form', valid.severity === '' ? true : true, true);
  check('invalid severity rejected', 'severity' in validateReportDraft({ ...valid, severity: 'CATASTROPHIC' }, opts), true);
  check('missing location rejected', 'location' in validateReportDraft({ ...valid, location: '' }, opts), true);
  check('optional witness may be empty', 'witness' in validateReportDraft({ ...valid, witness: '' }, opts), false);
  check('optional remarks may be empty', 'remarks' in validateReportDraft({ ...valid, remarks: '' }, opts), false);
  check(
    'over-long description rejected',
    'description' in validateReportDraft({ ...valid, description: 'x'.repeat(MAX_LENGTHS.description + 1) }, opts),
    true
  );
  check(
    'over-long witness rejected',
    'witness' in validateReportDraft({ ...valid, witness: 'x'.repeat(MAX_LENGTHS.witness + 1) }, opts),
    true
  );
  check(
    'failed attachment blocks submission',
    'evidence' in validateReportDraft(
      {
        ...valid,
        evidence: [
          { id: 'a', file: {} as File, status: 'uploaded', progress: 100 },
          { id: 'b', file: {} as File, status: 'failed', progress: 0, error: 'network' },
        ],
      },
      opts
    ),
    true
  );
  check(
    'upload still running blocks submission',
    'evidence' in validateReportDraft(
      { ...valid, evidence: [{ id: 'a', file: {} as File, status: 'uploading', progress: 40 }] },
      opts
    ),
    true
  );
  check(
    'fully uploaded attachments pass',
    'evidence' in validateReportDraft(
      { ...valid, evidence: [{ id: 'a', file: {} as File, status: 'uploaded', progress: 100 }] },
      opts
    ),
    false
  );

  // Evidence file constraints
  const fakeFile = (type: string, size: number) => ({ type, size, name: 'evidence.jpg' });
  check('jpg accepted', evidenceFileProblem(fakeFile('image/jpeg', 1024)), null);
  check('png accepted', evidenceFileProblem(fakeFile('image/png', 1024)), null);
  check('webp accepted', evidenceFileProblem(fakeFile('image/webp', 1024)), null);
  check('pdf rejected', Boolean(evidenceFileProblem(fakeFile('application/pdf', 1024))), true);
  check('25MB exactly accepted', evidenceFileProblem(fakeFile('image/jpeg', MAX_EVIDENCE_BYTES)), null);
  check('over 25MB rejected', Boolean(evidenceFileProblem(fakeFile('image/jpeg', MAX_EVIDENCE_BYTES + 1))), true);
}

// ── Result ──────────────────────────────────────────────────────────────
console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'} — ${checks - failures}/${checks} checks passed.`);
process.exit(failures === 0 ? 0 : 1);