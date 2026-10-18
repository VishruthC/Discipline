/**
 * Prove, with a real session, whether an account's missing role claim is what
 * blocks its case reads.
 *
 * Usage: npm run diagnose:account -- <email>
 *
 * Runs the faculty query twice with the same real uid:
 *   A) a token with NO role claim        — the account's state today
 *   B) a token WITH  role=<dir role>     — what setting the claim would give
 */
import { resolve } from 'path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp as initClientApp } from 'firebase/app';
import { getAuth as getClientAuth, signInWithCustomToken } from 'firebase/auth';
import { getFirestore as getClientFirestore, collection, query, where, getDocs } from 'firebase/firestore';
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

const email = process.argv.find((a) => a.includes('@'));
if (!email) {
  console.error('Usage: npm run diagnose:account -- <email>');
  process.exit(1);
}

const adminApp = initializeApp({ credential: cert(resolve(process.cwd(), 'serviceAccountKey.json')) });
const db = getFirestore(adminApp);
const adminAuth = getAuth(adminApp);

async function probe(token: string, label: string, keys: string[]) {
  const app = initClientApp(CLIENT_CONFIG, `client-${Math.random().toString(36).slice(2)}`);
  const auth = getClientAuth(app);
  const db2 = getClientFirestore(app);
  await signInWithCustomToken(auth, token);

  for (const key of keys) {
    for (const field of ['reportedBy', 'reported_by']) {
      try {
        const snap = await getDocs(query(collection(db2, 'cases'), where(field, '==', key)));
        console.log(`  ALLOWED  ${label} · where ${field} == ${key}  → ${snap.size} result(s)`);
      } catch (err: any) {
        console.log(`  DENIED   ${label} · where ${field} == ${key}  → ${err?.code || ''}`);
      }
    }
  }
}

async function main() {
  const authUser = await adminAuth.getUserByEmail(email);
  const uid = authUser.uid;
  const dirDoc = await db.collection('users').where('email', '==', email).get();
  const dirRow: Record<string, unknown> | null = dirDoc.empty
    ? null
    : ({ id: dirDoc.docs[0].id, ...dirDoc.docs[0].data() } as Record<string, unknown>);

  console.log(`\nAccount ${email}`);
  console.log(`  uid            : ${uid}`);
  console.log(`  directory role : ${dirRow?.role ?? '(not in directory)'}  (docId ${dirRow?.id ?? '—'})`);
  console.log(`  directory ident: ${dirRow?.identifier ?? '(none)'}`);
  console.log(`  claims today   : ${JSON.stringify(authUser.customClaims ?? {})}\n`);

  const keys = [uid, dirRow?.identifier, dirRow?.id].filter(Boolean).map(String);

  console.log('A) token with NO role claim (the state today):');
  const bare = await adminAuth.createCustomToken(uid);
  await probe(bare, 'no claim', keys);

  console.log(
    `\nB) token WITH role=${dirRow?.role} identifier=${dirRow?.identifier ?? dirRow?.id} (after set-roles):`
  );
  const claimed = await adminAuth.createCustomToken(uid, {
    role: String(dirRow?.role || '').toLowerCase(),
    identifier: dirRow?.identifier || dirRow?.id,
  });
  await probe(claimed, 'with claim', keys);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error('Failed:', err?.message || err);
    process.exit(1);
  }
);