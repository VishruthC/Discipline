/**
 * Read-only diagnostic: checks custom claims for admin users and dumps the
 * Firestore `users` collection so provisioning issues are visible.
 *
 * Usage: npx tsx scripts/diagnose-users.ts [email]
 */
import { existsSync } from 'fs';
import { resolve } from 'path';
import * as dotenv from 'dotenv';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

dotenv.config();

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
  ? resolve(process.env.GOOGLE_APPLICATION_CREDENTIALS)
  : resolve(process.cwd(), 'serviceAccountKey.json');

if (!existsSync(keyPath)) {
  console.error(`Service account key not found at: ${keyPath}`);
  process.exit(1);
}

initializeApp({ credential: cert(keyPath) });

async function main() {
  // 1. Firestore users collection — the login fallback reads this
  const snap = await getFirestore().collection('users').get();
  console.log(`--- Firestore "users" collection: ${snap.size} document(s) ---`);
  snap.forEach((doc) => {
    const d = doc.data();
    console.log(
      `  docId=${doc.id}  email=${d.email ?? '(none)'}  role=${d.role ?? '(none)'}  full_name=${d.full_name ?? d.fullName ?? '(none)'}  identifier=${d.identifier ?? '(none)'}`
    );
  });
  if (snap.size === 0) {
    console.log('  (empty — no user records are actually registered in the database)');
  }

  // 2. Firebase Auth accounts + custom claims — the rules read these
  const target = process.argv[2];
  const authUsers = await getAuth().listUsers(100);
  console.log(`\n--- Firebase Auth accounts: ${authUsers.users.length} ---`);
  for (const u of authUsers.users) {
    const claim = u.customClaims ? JSON.stringify(u.customClaims) : '(none)';
    const marker = target && u.email?.toLowerCase() === target.toLowerCase() ? '  <-- target' : '';
    console.log(`  email=${u.email}  claims=${claim}${marker}`);
  }

  if (target) {
    try {
      const u = await getAuth().getUserByEmail(target);
      console.log(`\nTarget ${target}: customClaims = ${JSON.stringify(u.customClaims ?? {})}`);
      console.log('If claims are empty, run: npm run set-roles <email> <role>  then SIGN OUT AND BACK IN.');
    } catch {
      console.log(`\nTarget ${target}: no Firebase Auth account with this email (has it ever signed in with Google?)`);
    }
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error('Diagnostic failed:', err.message || err);
    process.exit(1);
  }
);
