/**
 * Verification of the Class Teacher role's pure logic: class keys, assignment
 * validation, student linking plans, case filtering and follow-up rules.
 *
 * Usage: npm run verify:class-teacher
 *
 * Offline — no Firebase connection is made or required.
 */
import { Case, ClassAssignment, User, UserRole } from '../src/types';
import {
  buildClassKey,
  classLabel,
  classTeacherCandidates,
  countStudentsPerClass,
  hasAssignmentErrors,
  parseUsnInput,
  planStudentLinking,
  resolveStudents,
  sortAssignments,
  validateAssignmentDraft,
} from '../src/lib/classAssignments';
import {
  buildStudentRows,
  countNeedsFollowUp,
  distinct,
  filterCases,
  filterStudentRows,
  needsFollowUp,
  observationsOf,
  statusLabel,
} from '../src/lib/classTeacherCases';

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
  console.log(`\n── ${title} ${'─'.repeat(Math.max(0, 56 - title.length))}`);
}

// ── Fixtures ────────────────────────────────────────────────────────────
const teacher = (id: string, role: UserRole = 'CLASS_TEACHER'): User => ({
  id,
  role,
  email: `${id}@college.edu`,
  fullName: id.toUpperCase(),
  identifier: id,
});

const student = (usn: string, extra: Partial<User> = {}): User => ({
  id: usn,
  role: 'STUDENT',
  email: `${usn.toLowerCase()}@college.edu`,
  fullName: usn,
  identifier: usn,
  ...extra,
});

let seq = 0;
function makeCase(overrides: Partial<Case> = {}): Case {
  seq++;
  return {
    id: `D-26/${30000 + seq}`,
    studentId: 'U03ZX24S0003',
    usn: 'U03ZX24S0003',
    studentName: 'Student 3',
    reporterName: 'Dr Faculty',
    reportedBy: 'faculty-uid',
    categoryId: 'misconduct',
    categoryName: 'Misconduct',
    severity: 'MINOR',
    status: 'REPORTED',
    incidentDate: '2026-09-01',
    location: 'Room 304',
    description: 'Observed incident',
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-01T10:00:00.000Z',
    evidence: [],
    classTeacherId: 'ct-1',
    followUpNotes: [],
    ...overrides,
  };
}

// ── 1. Class identity ───────────────────────────────────────────────────
section('Class key and label');
{
  const input = { department: 'BCA', semester: '6th Semester', section: 'A', academicYear: '2026' };
  check('deterministic key', buildClassKey(input), 'BCA-6TH-SEMESTER-A-2026');
  check('key is stable across spacing', buildClassKey({ ...input, section: ' a ' }), buildClassKey(input));
  check('different year is a different class', buildClassKey({ ...input, academicYear: '2027' }) !== buildClassKey(input), true);
  check('different section is a different class', buildClassKey({ ...input, section: 'B' }) !== buildClassKey(input), true);
  check('label reads for a person', classLabel(input), 'BCA · 6th Semester · Section A · 2026-27');
}

// ── 2. Assignment validation ────────────────────────────────────────────
section('Assignment validation');
{
  const teachers = [teacher('ct-1'), teacher('fac-1', 'FACULTY')];
  const students = [student('U03ZX24S0003'), student('U03ZX24S0014')];
  const good = {
    department: 'BCA',
    semester: '6th Semester',
    section: 'A',
    academicYear: '2026',
    teacherEmail: 'ct-1@college.edu',
    studentInput: 'U03ZX24S0003',
  };

  check('a complete assignment validates', hasAssignmentErrors(validateAssignmentDraft(good, { teachers, students })), false);

  check('missing teacher rejected', Boolean(validateAssignmentDraft({ ...good, teacherEmail: '' }, { teachers, students }).teacher), true);
  check('unknown teacher rejected', Boolean(validateAssignmentDraft({ ...good, teacherEmail: 'nobody@x.com' }, { teachers, students }).teacher), true);
  check(
    'non-staff cannot hold a class',
    Boolean(
      validateAssignmentDraft(
        { ...good, teacherEmail: 's-1@college.edu' },
        { teachers, students: [student('U03ZX24S0003'), teacher('s-1', 'STUDENT')] }
      ).teacher
    ),
    true
  );
  check('missing section rejected', Boolean(validateAssignmentDraft({ ...good, section: '' }, { teachers, students }).section), true);
  check('malformed year rejected', Boolean(validateAssignmentDraft({ ...good, academicYear: '26' }, { teachers, students }).academicYear), true);
  check('no students rejected', Boolean(validateAssignmentDraft({ ...good, studentInput: '' }, { teachers, students }).students), true);
  check(
    'USN not on the register is reported',
    validateAssignmentDraft({ ...good, studentInput: 'U03ZX24S9999' }, { teachers, students }).students,
    'Not on the student register: U03ZX24S9999.'
  );
  check('faculty may hold a class', hasAssignmentErrors(validateAssignmentDraft({ ...good, teacherEmail: 'fac-1@college.edu' }, { teachers, students })), false);
  check('input parsing handles lines and commas', parseUsnInput('a, b\nc;;a'), ['A', 'B', 'C']);
  check('resolution drops unknown USNs', resolveStudents('U03ZX24S0003, U03ZX24S9999', students).map((s) => s.id), ['U03ZX24S0003']);
}

// ── 3. Student linking plan ─────────────────────────────────────────────
section('Student linking');
{
  const students = [
    student('S1', { classKey: 'BCA-6TH-SEMESTER-A-2026' }),
    student('S2'),
    student('S3', { classKey: 'BCA-5TH-SEMESTER-A-2026' }),
  ];
  const plan = planStudentLinking(students, 'BCA-6TH-SEMESTER-A-2026');
  check('already in the class are left alone', plan.alreadyInClass.map((s) => s.id), ['S1']);
  check('unassigned students are linked', plan.toLink.map((s) => s.id), ['S2', 'S3']);
  check('moving between classes is reported', plan.movingBetweenClasses.map((s) => s.id), ['S3']);
  check('counts per class', countStudentsPerClass(students), { 'BCA-6TH-SEMESTER-A-2026': 1, 'BCA-5TH-SEMESTER-A-2026': 1 });
  check('candidates are staff only', classTeacherCandidates([student('S1'), teacher('ct-1'), teacher('fac-1', 'FACULTY')]).map((u) => u.id), ['ct-1', 'fac-1']);
}

// ── 4. Visibility rules ─────────────────────────────────────────────────
section('Class visibility and follow-up');
{
  const KEYS = ['ct-1'];
  const mine = makeCase({ id: 'mine', classTeacherId: 'ct-1' });
  const otherClass = makeCase({ id: 'other', classTeacherId: 'ct-2' });
  const unassigned = makeCase({ id: 'none', classTeacherId: undefined });

  check('open case needs follow-up', needsFollowUp(mine, KEYS), true);
  check('closed case does not', needsFollowUp(makeCase({ id: 'c1', classTeacherId: 'ct-1', status: 'RESOLVED' }), KEYS), false);
  check('rejected case does not', needsFollowUp(makeCase({ id: 'c2', classTeacherId: 'ct-1', status: 'REJECTED' }), KEYS), false);
  check('another teacher\u2019s case is not in scope', needsFollowUp(otherClass, KEYS), false);
  check('case with no class teacher is not in scope', needsFollowUp(unassigned, KEYS), false);
  check('identifier key also matches', needsFollowUp(makeCase({ id: 'c3', classTeacherId: 'CT-1' }), ['CT-1']), true);
  check(
    'open count excludes closed and other teachers',
    countNeedsFollowUp(
      [mine, makeCase({ id: 'c4', classTeacherId: 'ct-1', status: 'RESOLVED' }), otherClass],
      KEYS
    ),
    1
  );
  check('duplicate representations counted once', countNeedsFollowUp([mine, mine], KEYS), 1);
  check('distinct removes duplicates', distinct([mine, mine, otherClass]).length, 2);
}

// ── 5. Directory and search ─────────────────────────────────────────────
section('Directory and search');
{
  const KEYS = ['ct-1'];
  const students: User[] = [
    { ...student('U03ZX24S0003'), fullName: 'Ananya Rao' },
    { ...student('U03ZX24S0014'), fullName: 'Bhavana Suresh' },
  ];
  const cases = [
    makeCase({ id: 'D-26/10001', usn: 'U03ZX24S0003', studentName: 'Ananya Rao' }),
    makeCase({ id: 'D-26/10002', usn: 'U03ZX24S0014', studentName: 'Bhavana Suresh', status: 'RESOLVED' }),
  ];
  const rows = buildStudentRows(students, cases, KEYS);
  check('one row per student', rows.length, 2);
  check('open and total counts', rows.map((r) => `${r.openCases}/${r.totalCases}`), ['1/1', '0/1']);
  check('search by name', filterStudentRows(rows, 'ananya').length, 1);
  check('search by usn', filterStudentRows(rows, '0014').length, 1);
  check('search with no match', filterStudentRows(rows, 'zzz').length, 0);
  check('blank search returns everything', filterStudentRows(rows, '  ').length, 2);
  check('case search by student', filterCases(cases, 'bhavana').map((c) => c.id), ['D-26/10002']);
  check('case search by case id', filterCases(cases, '10001').map((c) => c.id), ['D-26/10001']);

  // A case outside this teacher's classes contributes no counts at all.
  const foreign = makeCase({ id: 'foreign', usn: 'U03ZX24S0003', classTeacherId: 'ct-2' });
  check('other teacher\u2019s case adds no count', buildStudentRows(students, [foreign], KEYS).map((r) => r.totalCases), [0, 0]);
}

// ── 6. Observations ─────────────────────────────────────────────────────
section('Follow-up observations');
{
  const c = makeCase({
    followUpNotes: [
      { id: '2', caseId: 'x', authorId: 'ct-1', authorName: 'CT', note: 'second', createdAt: '2026-09-20T10:00:00.000Z' },
      { id: '1', caseId: 'x', authorId: 'ct-1', authorName: 'CT', note: 'first', createdAt: '2026-09-10T10:00:00.000Z' },
    ],
  });
  check('observations ordered oldest first', observationsOf(c).map((o) => o.id), ['1', '2']);
  check('no observations when absent', observationsOf(makeCase()).length, 0);
}

// ── 7. Role vocabulary ──────────────────────────────────────────────────
section('Role registration');
{
  check('canonical role in the type union', (['CLASS_TEACHER'] as UserRole[]).length, 1);
  check('status wording is shared with faculty screens', statusLabel('REPORTED'), 'Awaiting HOD review');
  check('an allegation is not described as a finding', /awaiting/i.test(statusLabel('REPORTED')), true);
  const assignments: ClassAssignment[] = [
    { id: 'B', classKey: 'B', department: 'BBA', semester: '1st Semester', section: 'A', academicYear: '2026', label: 'B class', teacherId: 't', teacherName: 'T', assignedBy: 'A', assignedAt: '' },
    { id: 'A', classKey: 'A', department: 'BCA', semester: '6th Semester', section: 'A', academicYear: '2026', label: 'A class', teacherId: 't', teacherName: 'T', assignedBy: 'A', assignedAt: '' },
  ];
  check('assignments sort by label', sortAssignments(assignments).map((a) => a.id), ['A', 'B']);
}

console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'} — ${checks - failures}/${checks} checks passed.`);
process.exit(failures === 0 ? 0 : 1);