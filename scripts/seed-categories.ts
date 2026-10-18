/**
 * Idempotent seed of the incident categories defined by the requirements
 * document (Project 2 → Section 4: Incident Categories).
 *
 * Usage:
 *   npm run seed-categories                      create only what is missing
 *   npm run seed-categories -- --restrict        also DISABLE any category that
 *                                                is not one of the documented ten
 *
 * Safety:
 *   • Only categories that do not exist yet are created — matched by stable id
 *     or by an existing name (case-insensitive).
 *   • Existing categories are never overwritten, disabled or deleted by the
 *     default run, so an administrator's own categories and edits are preserved.
 *   • Re-running the command creates nothing and changes nothing.
 *   • --restrict only sets `disabled: true`. Nothing is ever deleted, and an
 *     administrator can re-enable a category from Admin → Settings at any time.
 *     Historical incidents keep their stored category name either way.
 *
 * Requires a working service account key (serviceAccountKey.json). The
 * Admin → Settings screen exposes the same create-only operation for an
 * administrator signed into the app, which does not need this script.
 */
import { resolve } from 'path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as dotenv from 'dotenv';
import { planRecommendedCategorySeed } from '../src/lib/recommendedCategories';

dotenv.config();
initializeApp({ credential: cert(resolve(process.cwd(), 'serviceAccountKey.json')) });

const restrict = process.argv.includes('--restrict');

async function main() {
  const db = getFirestore();
  const snapshot = await db.collection('categories').get();

  const documented = new Set(planRecommendedCategorySeed([]).toCreate.map((c) => c.id));
  const existing = snapshot.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: String(data.name ?? ''),
      disabled: Boolean(data.disabled),
      ref: d.ref,
    };
  });

  const { toCreate, skipCount } = planRecommendedCategorySeed(existing);

  console.log(`categories collection currently holds ${existing.length} document(s).`);

  if (toCreate.length > 0) {
    const batch = db.batch();
    for (const category of toCreate) {
      batch.set(
        db.collection('categories').doc(category.id),
        { name: category.name, disabled: false, seededFrom: 'requirements-document' },
        { merge: true }
      );
      console.log(`  + ${category.id}  "${category.name}"`);
    }
    await batch.commit();
    console.log(
      `Created ${toCreate.length} categor${toCreate.length === 1 ? 'y' : 'ies'}; ${skipCount} already existed.`
    );
  } else {
    console.log(`Nothing to create — all ${skipCount} documented categories already exist.`);
  }

  if (!restrict) return;

  const toDisable = existing.filter((c) => !documented.has(c.id) && !c.disabled);
  if (toDisable.length === 0) {
    console.log('--restrict: every enabled category is one of the documented ten. Nothing to disable.');
    return;
  }

  const batch = db.batch();
  for (const category of toDisable) {
    batch.set(category.ref, { disabled: true }, { merge: true });
    console.log(`  - disabled ${category.id}  "${category.name}"`);
  }
  await batch.commit();
  console.log(
    `Disabled ${toDisable.length} categor${toDisable.length === 1 ? 'y' : 'ies'}. Nothing was deleted; re-enable ` +
      'from Admin → Settings if any of them should return to the reporting form.'
  );
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error('Seed failed:', err?.message || err);
    console.error(
      'A service account key that cannot authenticate is the usual cause — regenerate it in the Firebase console ' +
        'and replace serviceAccountKey.json.'
    );
    process.exit(1);
  }
);