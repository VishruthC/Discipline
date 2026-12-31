/**
 * Idempotent seed of the ten disciplinary action types the institution starts
 * with (Warning, Written Warning, … Counselling Referral).
 *
 * Usage:
 *   npm run seed:action-types
 *
 * Safety:
 *   • Missing types are created by stable id; an existing type with the same
 *     name (case-insensitive) is also treated as present.
 *   • Existing documents are never overwritten, disabled or deleted, so an
 *     administrator's edits are preserved.
 *   • Re-running the command creates nothing and changes nothing.
 *
 * Requires serviceAccountKey.json, like the other administrative scripts. The
 * same create-only operation is available from Admin → Settings for an
 * administrator signed into the app.
 */
import { resolve } from 'path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as dotenv from 'dotenv';
import {
  RECOMMENDED_ACTION_TYPES,
  planRecommendedActionTypes,
} from '../src/lib/recommendedActionTypes';

dotenv.config({ quiet: true });
initializeApp({ credential: cert(resolve(process.cwd(), 'serviceAccountKey.json')) });

async function main() {
  const db = getFirestore();
  const snapshot = await db.collection('action_types').get();

  const existing = snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      name: String(data.name ?? ''),
      ref: doc.ref,
    };
  });

  const { toCreate, skipCount } = planRecommendedActionTypes(existing);

  console.log(`action_types collection currently holds ${existing.length} document(s).`);
  console.log(`Recommended defaults: ${RECOMMENDED_ACTION_TYPES.length}.`);

  if (toCreate.length > 0) {
    const batch = db.batch();
    for (const actionType of toCreate) {
      batch.set(
        db.collection('action_types').doc(actionType.id),
        {
          name: actionType.name,
          disabled: false,
          seededFrom: 'project-defaults',
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      console.log(`  + ${actionType.id}  "${actionType.name}"`);
    }
    await batch.commit();
    console.log(
      `Created ${toCreate.length} action type${toCreate.length === 1 ? '' : 's'}; ` +
        `${skipCount} already existed.`
    );
  } else {
    console.log(`Nothing to create — all ${skipCount} action types already exist.`);
  }

  // Read back so the operator sees the real stored state, not just the plan.
  const after = await db.collection('action_types').get();
  console.log(`Verification: action_types now holds ${after.size} document(s).`);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error('Seed failed:', err?.message || err);
    console.error(
      'A service account key that cannot authenticate is the usual cause — regenerate it in the ' +
        'Firebase console and replace serviceAccountKey.json.'
    );
    process.exit(1);
  }
);
