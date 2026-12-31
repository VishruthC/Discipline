/**
 * College Discipline Monitoring System — Custom Claims Provisioning Script
 *
 * Sets { role, identifier } custom claims on Firebase Auth users. These claims
 * are enforced by firestore.rules / storage.rules and read by AuthContext.
 *
 * Usage:
 *   npx tsx scripts/set-user-roles.ts <email> [role] [identifier]
 *   npx tsx scripts/set-user-roles.ts --sync        (sync claims for every
 *        user found in the Firestore `users` collection)
 *
 * Prerequisites:
 *   1. Download a service account key: Firebase Console → Project Settings →
 *      Service Accounts → Generate New Private Key
 *   2. Save it as ./serviceAccountKey.json (gitignored) or set
 *      GOOGLE_APPLICATION_CREDENTIALS to its path
 *
 * Notes:
 *   - Claims propagate on the user's next token refresh; users must sign out
 *     and back in to pick up new roles immediately.
 *   - If [role] is omitted, the role is read from the users collection.
 *   - If [identifier] is omitted, it is read from the users collection.
 */

import { existsSync } from 'fs';
import { resolve } from 'path';
import * as dotenv from 'dotenv';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

dotenv.config();

// The canonical claim values the security rules check. Keep in step with the
// roles the application accepts (src/lib/api.ts → normalizeRole and
// src/contexts/AuthContext.tsx → mapRole); a role missing here would be
// accepted on screen but refused at the provisioning step.
const VALID_ROLES = [
  'student',
  'faculty',
  'class_teacher',
  'hod',
  'principal',
  'counsellor',
  'committee',
  'admin',
];

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
  ? resolve(process.env.GOOGLE_APPLICATION_CREDENTIALS)
  : resolve(process.cwd(), 'serviceAccountKey.json');

if (!existsSync(keyPath)) {
  console.error(
    `Service account key not found at: ${keyPath}\n` +
    'Download it from Firebase Console → Project Settings → Service Accounts,\n' +
    'save as serviceAccountKey.json in the project root, or set GOOGLE_APPLICATION_CREDENTIALS.'
  );
  process.exit(1);
}

initializeApp({ credential: cert(keyPath) });

async function resolveRoleAndIdentifier(email: string, role?: string, identifier?: string) {
  let resolvedRole = role;
  let resolvedIdentifier = identifier;

  if (!resolvedRole || !resolvedIdentifier) {
    const snap = await getFirestore()
      .collection('users')
      .where('email', '==', email)
      .limit(1)
      .get();

    if (!snap.empty) {
      const data = snap.docs[0].data();
      if (!resolvedRole) resolvedRole = data.role as string | undefined;
      if (!resolvedIdentifier) resolvedIdentifier = data.identifier as string | undefined;
    }
  }

  if (!resolvedRole) {
    throw new Error(`No role provided and no users record found for ${email}`);
  }

  // Accept the spellings people actually type, and store the canonical value
  // the security rules read — the same normalisation the application performs.
  const normalizedRole = String(resolvedRole)
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (!VALID_ROLES.includes(normalizedRole)) {
    throw new Error(`Invalid role "${resolvedRole}". Valid roles: ${VALID_ROLES.join(', ')}`);
  }

  return { role: normalizedRole, identifier: resolvedIdentifier || null };
}

async function setClaimsForEmail(email: string, role?: string, identifier?: string) {
  const authUser = await getAuth().getUserByEmail(email);
  const claims = await resolveRoleAndIdentifier(email, role, identifier);
  await getAuth().setCustomUserClaims(authUser.uid, claims);
  console.log(`OK  ${email}  role=${claims.role}  identifier=${claims.identifier ?? '-'}`);
}

async function syncAll() {
  const snap = await getFirestore().collection('users').get();
  if (snap.empty) {
    console.log('No user records found in the users collection.');
    return;
  }

  let updated = 0;
  let skipped = 0;

  for (const doc of snap.docs) {
    const data = doc.data();
    if (!data.email || !data.role) {
      skipped++;
      continue;
    }
    try {
      await setClaimsForEmail(data.email as string);
      updated++;
    } catch (err: any) {
      console.warn(`SKIP  ${data.email}  ${err.message || err}`);
      skipped++;
    }
  }

  console.log(`\nDone. Updated: ${updated}, skipped: ${skipped}`);
}

async function main() {
  const args = process.argv.slice(2);

  if (args[0] === '--sync') {
    await syncAll();
  } else {
    const [email, role, identifier] = args;
    if (!email) {
      console.error(
        'Usage:\n' +
        '  npx tsx scripts/set-user-roles.ts <email> [role] [identifier]\n' +
        '  npx tsx scripts/set-user-roles.ts --sync'
      );
      process.exit(1);
    }
    await setClaimsForEmail(email, role, identifier);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error('Failed:', err.message || err);
  process.exit(1);
});
