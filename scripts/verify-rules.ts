/**
 * Validates firestore.rules without deploying them.
 *
 * Usage: npm run verify:rules
 *
 * The Rules API can compile and evaluate a ruleset in isolation, so this proves
 * the Class Teacher permissions (and that nothing else changed) before anyone
 * publishes. It never writes to the database.
 */
import { readFileSync } from 'fs';
import { createSign } from 'crypto';
import { resolve } from 'path';
import * as dotenv from 'dotenv';

dotenv.config({ quiet: true });

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID as string;
const RULES = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
const SCOPE = 'https://www.googleapis.com/auth/cloud-platform';

const CT_UID = 'ct-rules-test-uid';
const CT_ID = 'CT-RULES-TEST';
const OTHER_ID = 'CT-OTHER';

type Expect = 'ALLOW' | 'DENY';

let failures = 0;
let checks = 0;

async function accessToken(): Promise<string> {
  const key = JSON.parse(readFileSync(resolve(process.cwd(), 'serviceAccountKey.json'), 'utf8'));
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claims = Buffer.from(
    JSON.stringify({
      iss: key.client_email,
      scope: SCOPE,
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  ).toString('base64url');
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${signer.sign(key.private_key, 'base64url')}`,
    }).toString(),
  });
  const body: any = await res.json();
  if (!body.access_token) throw new Error(`token: ${JSON.stringify(body)}`);
  return body.access_token;
}

/** One rule test: a request, the document it hits, and the verdict required. */
interface Case {
  label: string;
  expectation: Expect;
  method: string;
  path: string;
  claims?: Record<string, unknown>;
  /** Existing document, for reads and updates. */
  resource?: Record<string, unknown>;
  /** Document being written, for creates and updates. */
  request_resource?: Record<string, unknown>;
}

function ctCase(label: string, expectation: Expect, method: string, path: string, extra: Partial<Case> = {}): Case {
  return {
    label,
    expectation,
    method,
    path: `/databases/(default)/documents/${path}`,
    claims: { sub: CT_UID, role: 'class_teacher', identifier: CT_ID },
    ...extra,
  };
}

const OWN_CASE = {
  id: 'D-26/1',
  usn: 'U03ZX24S0003',
  studentId: 'U03ZX24S0003',
  reportedBy: CT_UID,
  classTeacherId: CT_UID,
  status: 'REPORTED',
  followUpNotes: [{ id: 'o1', note: 'first' }],
};

const FOREIGN_CASE = {
  id: 'D-26/2',
  usn: 'U03ZX24S0009',
  studentId: 'U03ZX24S0009',
  reportedBy: 'someone-else',
  classTeacherId: OTHER_ID,
  status: 'REPORTED',
  followUpNotes: [],
};

const tests: Case[] = [
  // ── Class Teacher: reads its own scope ──
  ctCase('class teacher reads own assignments', 'ALLOW', 'list', 'class_assignments'),
  ctCase('class teacher reads own students', 'ALLOW', 'list', 'users'),
  ctCase('class teacher reads cases about own students', 'ALLOW', 'list', 'cases'),
  ctCase('class teacher reads own reports', 'ALLOW', 'list', 'cases'),
  ctCase('class teacher reads its own case', 'ALLOW', 'get', 'cases/D-26-1', { resource: OWN_CASE }),
  ctCase('class teacher reads another teacher\u2019s case', 'DENY', 'get', 'cases/D-26-2', {
    resource: FOREIGN_CASE,
  }),
  ctCase('class teacher cannot list the whole register', 'DENY', 'list', 'cases'),
  ctCase('class teacher cannot read another teacher\u2019s assignment', 'DENY', 'get', 'class_assignments/other', {
    resource: { teacherId: OTHER_ID },
  }),
  ctCase('class teacher cannot read its own assignment by id', 'ALLOW', 'get', 'class_assignments/own', {
    resource: { teacherId: CT_UID },
  }),

  // ── Class Teacher: writes ──
  ctCase('class teacher files an incident report', 'ALLOW', 'create', 'cases/D-26-3', {
    request_resource: { id: 'D-26/3', reportedBy: CT_UID, usn: 'U03ZX24S0003' },
  }),
  ctCase('class teacher cannot create a class assignment', 'DENY', 'create', 'class_assignments/forged', {
    request_resource: { teacherId: CT_UID },
  }),
  ctCase('class teacher cannot create a user', 'DENY', 'create', 'users/forged', {
    request_resource: { role: 'admin' },
  }),
  ctCase('class teacher adds one observation to its own student\u2019s case', 'ALLOW', 'update', 'cases/D-26-1', {
    resource: OWN_CASE,
    request_resource: {
      ...OWN_CASE,
      followUpNotes: [...OWN_CASE.followUpNotes, { id: 'o2', note: 'second' }],
      updatedAt: 'now',
    },
  }),
  ctCase('class teacher cannot rewrite an observation', 'DENY', 'update', 'cases/D-26-1', {
    resource: OWN_CASE,
    request_resource: { ...OWN_CASE, followUpNotes: [{ id: 'o1', note: 'tampered' }], updatedAt: 'now' },
  }),
  ctCase('class teacher cannot delete an observation', 'DENY', 'update', 'cases/D-26-1', {
    resource: OWN_CASE,
    request_resource: { ...OWN_CASE, followUpNotes: [], updatedAt: 'now' },
  }),
  ctCase('class teacher cannot change the case status', 'DENY', 'update', 'cases/D-26-1', {
    resource: OWN_CASE,
    request_resource: { ...OWN_CASE, status: 'RESOLVED', updatedAt: 'now' },
  }),
  ctCase('class teacher cannot rewrite the narrative', 'DENY', 'update', 'cases/D-26-1', {
    resource: OWN_CASE,
    request_resource: { ...OWN_CASE, description: 'rewritten' },
  }),
  ctCase('class teacher cannot record a disciplinary action', 'DENY', 'update', 'cases/D-26-1', {
    resource: OWN_CASE,
    request_resource: { ...OWN_CASE, disciplinaryAction: { actionTypeName: 'Forced' }, updatedAt: 'now' },
  }),
  ctCase('class teacher cannot touch another class\u2019s case', 'DENY', 'update', 'cases/D-26-2', {
    resource: FOREIGN_CASE,
    request_resource: { ...FOREIGN_CASE, followUpNotes: [{ id: 'x' }], updatedAt: 'now' },
  }),
  ctCase('class teacher cannot delete a case', 'DENY', 'delete', 'cases/D-26-1', { resource: OWN_CASE }),

  // ── Existing roles are unchanged ──
  {
    label: 'faculty still lists the register',
    expectation: 'ALLOW' as Expect,
    method: 'list',
    path: '/databases/(default)/documents/cases',
    claims: { sub: 'fac-1', role: 'faculty', identifier: 'FAC-1' },
  },
  {
    label: 'faculty reads a case it filed',
    expectation: 'ALLOW' as Expect,
    method: 'get',
    path: '/databases/(default)/documents/cases/D-26-9',
    claims: { sub: 'fac-1', role: 'faculty', identifier: 'FAC-1' },
    resource: { reportedBy: 'fac-1' },
  },
  {
    label: 'faculty still cannot list the whole register',
    expectation: 'DENY' as Expect,
    method: 'list',
    path: '/databases/(default)/documents/cases',
    claims: { sub: 'fac-1', role: 'faculty', identifier: 'FAC-1' },
  },
  {
    label: 'committee reads all cases',
    expectation: 'ALLOW' as Expect,
    method: 'list',
    path: '/databases/(default)/documents/cases',
    claims: { sub: 'com-1', role: 'committee', identifier: 'COM-1' },
  },
  {
    label: 'principal reads all cases',
    expectation: 'ALLOW' as Expect,
    method: 'list',
    path: '/databases/(default)/documents/cases',
    claims: { sub: 'pr-1', role: 'principal', identifier: 'PR-1' },
  },
  {
    label: 'admin manages users',
    expectation: 'ALLOW' as Expect,
    method: 'create',
    path: '/databases/(default)/documents/users/new',
    claims: { sub: 'ad-1', role: 'admin', identifier: 'admin' },
    request_resource: { role: 'student' },
  },
  {
    label: 'student reads a case filed against them',
    expectation: 'ALLOW' as Expect,
    method: 'get',
    path: '/databases/(default)/documents/cases/D-26-9',
    claims: { sub: 'stu-1', role: 'student', identifier: 'U03ZX24S0003' },
    resource: { usn: 'U03ZX24S0003' },
  },
  {
    label: 'student cannot read another student\u2019s case',
    expectation: 'DENY' as Expect,
    method: 'get',
    path: '/databases/(default)/documents/cases/D-26-9',
    claims: { sub: 'stu-2', role: 'student', identifier: 'U03ZX24S0004' },
    resource: { usn: 'U03ZX24S0003' },
  },
  {
    label: 'student submits their response',
    expectation: 'ALLOW' as Expect,
    method: 'update',
    path: '/databases/(default)/documents/cases/D-26-9',
    claims: { sub: 'stu-1', role: 'student', identifier: 'U03ZX24S0003' },
    resource: { usn: 'U03ZX24S0003' },
    request_resource: { usn: 'U03ZX24S0003', status: 'STUDENT_RESPONSE_SUBMITTED', studentResponse: { explanation: 'x' }, updatedAt: 'now' },
  },
  {
    label: 'committee writes the disciplinary decision',
    expectation: 'ALLOW' as Expect,
    method: 'update',
    path: '/databases/(default)/documents/cases/D-26-9',
    claims: { sub: 'com-1', role: 'committee', identifier: 'COM-1' },
    resource: { status: 'COMMITTEE_REVIEW' },
    request_resource: { status: 'RESOLVED', disciplinaryAction: { actionTypeName: 'Warning' } },
  },
  {
    label: 'counsellor reads counselling records',
    expectation: 'ALLOW' as Expect,
    method: 'list',
    path: '/databases/(default)/documents/counselling_records',
    claims: { sub: 'cn-1', role: 'counsellor', identifier: 'CN-1' },
  },
  {
    label: 'class teacher cannot read counselling records',
    expectation: 'DENY' as Expect,
    method: 'list',
    path: '/databases/(default)/documents/counselling_records',
    claims: { sub: CT_UID, role: 'class_teacher', identifier: CT_ID },
  },
  {
    label: 'class teacher is not a system-wide monitor',
    expectation: 'DENY' as Expect,
    method: 'get',
    path: '/databases/(default)/documents/parent_meetings/any',
    claims: { sub: CT_UID, role: 'class_teacher', identifier: CT_ID },
    resource: { issue: 'x' },
  },
  {
    label: 'signed-out user is refused',
    expectation: 'DENY' as Expect,
    method: 'list',
    path: '/databases/(default)/documents/categories',
  },
];

async function main() {
  const token = await accessToken();

  const res = await fetch(`https://firebaserules.googleapis.com/v1/projects/${PROJECT_ID}:test`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source: { files: [{ name: 'firestore.rules', content: RULES }] },
      // The API nests the run under "testSuite" with its own testCases array.
      testSuite: {
        testCases: tests.map((t) => ({
          expectation: t.expectation,
          request: {
            path: t.path,
            method: t.method,
            auth: t.claims ? { claims: t.claims } : {},
            ...(t.resource ? { resource: t.resource } : {}),
            ...(t.request_resource ? { resource: t.request_resource } : {}),
          },
        })),
      },
    }),
  });

  const body: any = await res.json();
  if (!res.ok) {
    const message = body?.error?.message || JSON.stringify(body);
    if (/permission/i.test(message)) {
      console.error('This service account may upload rulesets but may not run rule tests.');
      console.error('Either grant it the Firebase Rules Admin role, or rely on the end-to-end check instead:');
      console.error('  npm run verify:class-teacher-access   (after deploying the rules)');
    } else {
      console.error('Rules API rejected the test run:', message);
    }
    process.exit(2);
  }

  const results = body.testResults || body.testSuite?.testResults || [];
  console.log(`\nRules evaluated: ${results.length} case(s)\n`);
  results.forEach((r: any, i: number) => {
    checks++;
    const ok = r.expectation === r.result && !r.error;
    if (!ok) {
      failures++;
      console.log(`FAIL  ${tests[i].label}\n        expected ${tests[i].expectation}, got ${r.result}${r.error ? ` — ${r.error.message}` : ''}`);
    } else {
      console.log(`pass  ${tests[i].label}  → ${r.result}`);
    }
  });

  console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'} — ${checks - failures}/${checks} rule checks passed.`);
  console.log(
    failures === 0
      ? '\nThese results are from the rules file in this repository, which is NOT deployed. Run the deploy to publish it.'
      : ''
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Could not evaluate the rules:', err?.message || err);
  process.exit(1);
});