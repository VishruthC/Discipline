/**
 * Verification of the CSV layer and the user-directory export.
 *
 * Usage: npm run verify:csv
 *
 * Offline — no browser or database involved. The download helper itself needs a
 * DOM, so it is exercised through the file-building functions it depends on.
 */
import { buildCsv, datedFilename, escapeCsvValue } from '../src/lib/csv';
import { USER_CSV_HEADERS, buildUsersCsv, countExportable } from '../src/lib/userExport';
import { User } from '../src/types';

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
  console.log(`\n── ${title} ${'─'.repeat(Math.max(0, 54 - title.length))}`);
}

const user = (over: Partial<User> = {}): User => ({
  id: 'U1',
  role: 'STUDENT',
  email: 'u1@college.edu',
  fullName: 'Ananya Rao',
  identifier: 'U03ZX24S0003',
  status: 'ACTIVE',
  ...over,
});

// ── 1. Escaping ─────────────────────────────────────────────────────────
section('CSV escaping');
{
  check('quotes are doubled', escapeCsvValue('He said "no"'), '"He said ""no"""');
  check('commas stay inside the field', escapeCsvValue('Room 3, Block A'), '"Room 3, Block A"');
  check('newlines stay inside the field', escapeCsvValue('line1\nline2'), '"line1\nline2"');
  check('carriage returns are normalised', escapeCsvValue('a\r\nb'), '"a\nb"');
  check('missing value is an empty quoted field', escapeCsvValue(undefined), '""');
  check('null value is an empty quoted field', escapeCsvValue(null), '""');
  check('numbers are quoted like every other field', escapeCsvValue(42), '"42"');
}

// ── 2. Document assembly ────────────────────────────────────────────────
section('CSV assembly');
{
  const csv = buildCsv(['Name', 'Note'], [['Rao, A', 'said "hi"']]);
  check('header row', csv.split('\r\n')[0], '"Name","Note"');
  check('one row per record', csv.split('\r\n').length, 2);
  check('comma and quote stay in their own column', csv.split('\r\n')[1], '"Rao, A","said ""hi"""');

  check('no records still yields a header', buildCsv(['A'], []).split('\r\n').length, 1);
}

// ── 3. Filenames ───────────────────────────────────────────────────────
section('Filenames');
{
  check('dated filename', datedFilename('users_directory', new Date('2026-10-19T08:30:00Z')), 'users_directory_2026-10-19.csv');
  check('prefix is kept', datedFilename('faculty_incident_reports', new Date('2026-01-05T00:00:00Z')).startsWith('faculty_incident_reports_'), true);
}

// ── 4. User directory export ────────────────────────────────────────────
section('User directory export');
{
  const users: User[] = [
    user(),
    user({ id: 'U2', identifier: 'U03ZX24S0014', fullName: 'Bhavana Suresh', email: 'bhavana@college.edu', section: 'A' }),
    user({ id: 'CT-1', role: 'CLASS_TEACHER', identifier: 'CT-1', fullName: 'Ramesh, K', email: 'ramesh@college.edu', status: 'ON_LEAVE' }),
  ];

  const csv = buildUsersCsv(users);
  const lines = csv.split('\r\n');

  check('header matches the directory columns', lines[0], USER_CSV_HEADERS.map(escapeCsvValue).join(','));
  check('one row per account', lines.length, 4);
  check('identifier is first', lines[1].startsWith('"U03ZX24S0003"'), true);
  check('role is stored in its canonical form', csv.includes('"CLASS_TEACHER"'), true);
  check('status defaults to ACTIVE', lines[1].includes('"ACTIVE"'), true);
  check('a name containing a comma stays in one field', lines[3], '"CT-1","Ramesh, K","ramesh@college.edu","CLASS_TEACHER","ON_LEAVE","","","","","",""');
  check('count matches the file', countExportable(users), 3);

  // The same account arriving twice (merged caches, a re-fetch) must produce
  // one row. Two records under different keys are two accounts, and are kept.
  const repeated = [...users, user({ id: 'U1' })];
  check('a repeated account collapses to one row', buildUsersCsv(repeated).split('\r\n').length, 4);
  check('count ignores the repeat', countExportable(repeated), 3);
  check('two distinct accounts stay two rows', countExportable([...users, user({ id: 'U9', identifier: 'U9' })]), 4);

  check('empty directory exports only a header', buildUsersCsv([]).split('\r\n').length, 1);
  check('count is zero for an empty directory', countExportable([]), 0);

  // A filtered list exports only what is in it — never the wider directory.
  const filtered = [users[2]];
  check('a filtered export contains only that account', buildUsersCsv(filtered).split('\r\n').length, 2);
}

console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'} — ${checks - failures}/${checks} checks passed.`);
process.exit(failures === 0 ? 0 : 1);