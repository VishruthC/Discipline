/**
 * Read-only: list staff accounts in the users directory and compare each one's
 * directory role against the custom claims the Firestore rules actually read.
 *
 * Usage: npm run diagnose:claims
 */
import { resolve } from 'path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const app = initializeApp({ credential: cert(resolve(process.cwd(), 'serviceAccountKey.json')) });
const db = getFirestore(app);
const auth = getAuth(app);

interface StaffRecord {
  docId: string;
  role: string;
  identifier?: string;
  email?: string;
}

async function main() {
  const snap = await db.collection('users').get();
  const rows: Record<string, unknown>[] = snap.docs.map((d) => ({ docId: d.id, ...d.data() }));
  const staff = rows.filter((u) => Boolean(u.role) && u.role !== 'student') as unknown as StaffRecord[];

  console.log(`${staff.length} staff record(s) in the users directory\n`);

  for (const u of staff) {
    const email = String(u.email || '');
    let claims: Record<string, unknown> | null = null;
    let authUid: string | null = null;
    let note = '';

    try {
      const user = await auth.getUserByEmail(email);
      authUid = user.uid;
      claims = (user.customClaims || {}) as Record<string, unknown>;
    } catch (err: any) {
      note = err?.code === 'user-not-found' ? 'no sign-in account with this email' : `lookup failed: ${err?.code}`;
    }

    const claimRole = claims?.role ? String(claims.role) : '(none)';
    const claimId = claims?.identifier ? String(claims.identifier) : '(none)';
    const ruleMatches = claimRole === String(u.role).toLowerCase();

    console.log(`email      : ${email}`);
    console.log(`directory  : docId=${u.docId} role=${u.role} identifier=${u.identifier ?? '(none)'}`);
    console.log(`sign-in uid: ${authUid ?? '(none)'} ${note}`);
    console.log(`claims     : role=${claimRole} identifier=${claimId}`);
    if (!authUid) {
      console.log('VERDICT    : never signs in — irrelevant to rules\n');
      continue;
    }
    if (claimRole === '(none)') {
      console.log('VERDICT    : NO ROLE CLAIM. The app can sign this person in via the directory,');
      console.log('             but every Firestore rule that checks role() will DENY them.\n');
      continue;
    }
    if (!ruleMatches) {
      console.log(`VERDICT    : claim role "${claimRole}" !== directory "${u.role}" → rules will DENY.\n`);
      continue;
    }
    const idMatches = claimId === String(u.identifier ?? '');
    console.log(
      `VERDICT    : rules match. identifier ${idMatches ? 'agrees with directory' : 'DIFFERS from directory'} → ` +
        'case reads are scoped to whichever value the case records hold.\n'
    );
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error('Failed:', err?.message || err);
    process.exit(1);
  }
);