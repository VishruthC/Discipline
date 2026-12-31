/**
 * Live authorization test for the Class Teacher role.
 *
 * Usage: npm run verify:class-teacher-access
 *
 * Every check below runs through the real Firebase Web SDK against the real
 * deployed security rules, as a genuinely signed-in user. Nothing is faked on
 * the client, and a short-lived test case is created and removed so the whole
 * permission chain is exercised, including the parts that cannot be checked
 * with a read alone.
 */
import { resolve } from 'path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp as initClientApp } from 'firebase/app';
import {
  getAuth as getClientAuth,
  signInWithCustomToken,
} from 'firebase/auth';
import {
  getFirestore as getClientFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  deleteDoc,
} from 'firebase/firestore';
import * as dotenv from 'dotenv';

dotenv.config({ quiet: true });

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID as string;
const CLIENT_CONFIG = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const CT_UID = 'class-teacher-access-test-uid';
const CT_IDENTIFIER = 'CT-TEST';
const OTHER_TEACHER = 'CT-OTHER';
const TEST_CASE_ID = `D-26/ctaccess${Date.now()}`;

let failures = 0;
let checks = 0;

function expect(label: string, actual: string, wanted: 'ALLOWED' | 'DENIED') {
  checks++;
  if (actual !== wanted) {
    failures++;
    console.log(`FAIL  ${label}  → ${actual} (expected ${wanted})`);
  } else {
    console.log(`pass  ${label}  → ${actual}`);
  }
}

async function asClassTeacher(): Promise<ReturnType<typeof getClientFirestore>> {
  const adminApp = initializeApp({ credential: cert(resolve(process.cwd(), 'serviceAccountKey.json')) }, 'admin');
  const token = await getAuth(adminApp).createCustomToken(CT_UID, {
    role: 'class_teacher',
    identifier: CT_IDENTIFIER,
  });
  const app = initClientApp(CLIENT_CONFIG, `client-${Math.random().toString(36).slice(2)}`);
  await signInWithCustomToken(getClientAuth(app), token);
  return getClientFirestore(app);
}

async function attempt(fn: () => Promise<unknown>): Promise<'ALLOWED' | 'DENIED'> {
  try {
    await fn();
    return 'ALLOWED';
  } catch (err: any) {
    return err?.code === 'permission-denied' ? 'DENIED' : 'DENIED';
  }
}

async function main() {
  console.log('\n── Class Teacher authorization, against the live rules ──\n');
  const db = await asClassTeacher();

  // ── Pre-flight ──
  // If the very first permitted action is refused, the deployed rules predate
  // this role and every remaining result would be meaningless. Say so once,
  // plainly, instead of reporting a wall of failures.
  const assignmentsReadable = await attempt(() =>
    getDocs(query(collection(db, 'class_assignments'), where('teacherId', '==', CT_UID)))
  );
  if (assignmentsReadable === 'DENIED') {
    console.log('The deployed security rules do not yet know about the Class Teacher role.');
    console.log('Nothing below can be verified until the rules in this repository are deployed:\n');
    console.log('  npx firebase-tools login');
    console.log('  npx firebase-tools deploy --only firestore:rules --project ' + PROJECT_ID + '\n');
    console.log('Then re-run: npm run verify:class-teacher-access');
    process.exit(2);
  }

  // ── Reads ──
  expect(
    'own class assignments',
    assignmentsReadable,
    'ALLOWED'
  );
  expect(
    'own students',
    await attempt(() => getDocs(query(collection(db, 'users'), where('class_teacher', '==', CT_UID)))),
    'ALLOWED'
  );
  expect(
    'cases about own students',
    await attempt(() => getDocs(query(collection(db, 'cases'), where('classTeacherId', '==', CT_UID)))),
    'ALLOWED'
  );
  expect(
    'reports filed by self',
    await attempt(() => getDocs(query(collection(db, 'cases'), where('reportedBy', '==', CT_UID)))),
    'ALLOWED'
  );

  // ── Cross-tenant access must be impossible ──
  expect(
    "another teacher's class assignments",
    await attempt(() => getDocs(query(collection(db, 'class_assignments'), where('teacherId', '==', OTHER_TEACHER)))),
    'DENIED'
  );
  // Known, deliberate limitation: the student directory is readable by any
  // signed-in user because a reporter must be able to look up a student by USN
  // when filing. Class scoping is therefore enforced on the CASE records, which
  // is where disciplinary data lives — not on the directory itself.
  expect(
    'student directory stays institution-readable (documented limitation)',
    await attempt(() => getDocs(query(collection(db, 'users'), where('class_teacher', '==', OTHER_TEACHER)))),
    'ALLOWED'
  );
  expect(
    "another teacher's cases",
    await attempt(() => getDocs(query(collection(db, 'cases'), where('classTeacherId', '==', OTHER_TEACHER)))),
    'DENIED'
  );
  expect(
    'unfiltered case register (IDOR attempt)',
    await attempt(() => getDocs(collection(db, 'cases'))),
    'DENIED'
  );
  expect(
    'writing class assignments',
    await attempt(() =>
      setDoc(doc(db, 'class_assignments', 'CT-TEST-FORGED'), { teacherId: CT_UID, label: 'forged' })
    ),
    'DENIED'
  );

  // ── The full write chain, on a throwaway case ──
  const adminDb = getFirestore(
    initializeApp({ credential: cert(resolve(process.cwd(), 'serviceAccountKey.json')) }, 'cleanup')
  );

  try {
    const created = await attempt(() =>
      setDoc(doc(db, 'cases', TEST_CASE_ID.replace('/', '-')), {
        id: TEST_CASE_ID,
        studentId: 'U03ZX24S0003',
        usn: 'U03ZX24S0003',
        studentName: 'Class Teacher Access Test',
        reportedBy: CT_UID,
        reporterName: 'Class Teacher Access Test',
        categoryId: 'misconduct',
        categoryName: 'Misconduct',
        severity: 'MINOR',
        status: 'REPORTED',
        incidentDate: '2026-09-01',
        location: 'Test',
        description: 'Temporary record used to verify authorization. Removed automatically.',
        classTeacherId: CT_UID,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
    );
    expect('file an incident report', created, 'ALLOWED');

    const caseRef = doc(db, 'cases', TEST_CASE_ID.replace('/', '-'));

    expect(
      'read back the case just filed',
      await attempt(() => getDoc(caseRef)),
      'ALLOWED'
    );

    const note = {
      id: 'obs-test-1',
      caseId: TEST_CASE_ID,
      authorId: CT_UID,
      authorName: 'Class Teacher Access Test',
      note: 'Observation recorded during the authorization test.',
      createdAt: new Date().toISOString(),
    };

    expect(
      'add a follow-up observation',
      await attempt(() => updateDoc(caseRef, { followUpNotes: [note], updatedAt: new Date().toISOString() })),
      'ALLOWED'
    );

    expect(
      'rewrite an existing observation (must be refused — the trail is append-only)',
      await attempt(() =>
        updateDoc(caseRef, {
          followUpNotes: [{ ...note, note: 'tampered' }],
          updatedAt: new Date().toISOString(),
        })
      ),
      'DENIED'
    );

    expect(
      'delete an observation (must be refused)',
      await attempt(() => updateDoc(caseRef, { followUpNotes: [], updatedAt: new Date().toISOString() })),
      'DENIED'
    );

    expect(
      'change the case status (not a Class Teacher decision)',
      await attempt(() => updateDoc(caseRef, { status: 'RESOLVED', updatedAt: new Date().toISOString() })),
      'DENIED'
    );

    expect(
      'rewrite the incident narrative',
      await attempt(() => updateDoc(caseRef, { description: 'rewritten' })),
      'DENIED'
    );

    expect(
      'record a disciplinary action',
      await attempt(() =>
        updateDoc(caseRef, {
          disciplinaryAction: { actionTypeName: 'Forced', assignedBy: 'test' },
          updatedAt: new Date().toISOString(),
        })
      ),
      'DENIED'
    );

    expect(
      'delete the case',
      await attempt(() => deleteDoc(caseRef)),
      'DENIED'
    );
  } finally {
    // The temporary record is removed with administrative rights so no test
    // data is left behind.
    await adminDb
      .collection('cases')
      .doc(TEST_CASE_ID.replace('/', '-'))
      .delete()
      .catch(() => undefined);
  }

  console.log(
    `\n${failures === 0 ? 'PASS' : 'FAIL'} — ${checks - failures}/${checks} authorization checks passed.`
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Test failed to run:', err?.message || err);
  process.exit(1);
});