import { ViolationCategory } from '../types';

/**
 * Incident categories defined by the requirements document
 * (Project 2: Discipline Management System → Section 4: Incident Categories).
 *
 * These ten values are the complete, closed set the document defines. They are
 * administrator *defaults*, not demo data: nothing is created automatically.
 * The admin-only "Restore Recommended Categories" action (Admin → Settings) and
 * `scripts/seed-categories.ts` both go through `planRecommendedCategorySeed`,
 * which creates ONLY the entries that are missing — matched by stable id or by
 * an existing name — so the operation is idempotent and never overwrites or
 * duplicates categories an administrator created or customised.
 *
 * Wording is reproduced exactly as the document states it. No description text
 * or policy notes are invented.
 */
export interface PlannedCategory {
  id: string;
  name: string;
  description?: string;
}

const RECOMMENDED_CATEGORIES: PlannedCategory[] = [
  { id: 'late-coming', name: 'Late coming' },
  { id: 'unauthorized-absence', name: 'Unauthorized absence' },
  { id: 'classroom-disturbance', name: 'Classroom disturbance' },
  { id: 'mobile-phone-violation', name: 'Mobile phone violation' },
  { id: 'misconduct', name: 'Misconduct' },
  { id: 'examination-malpractice', name: 'Examination malpractice' },
  { id: 'damage-to-college-property', name: 'Damage to college property' },
  { id: 'dress-code-violation', name: 'Dress code violation' },
  { id: 'disobedience', name: 'Disobedience' },
  { id: 'other', name: 'Other' },
];

/**
 * Decides which of the document's categories still need to be created.
 * A category is skipped when its id already exists OR when a category with the
 * same name (case-insensitive) already exists — so administrator customisations
 * are preserved and re-running the action changes nothing.
 */
export function planRecommendedCategorySeed(
  existing: Pick<ViolationCategory, 'id' | 'name'>[]
): { toCreate: PlannedCategory[]; skipCount: number } {
  const existingIds = new Set(existing.map((c) => c.id));
  const existingNames = new Set(existing.map((c) => c.name.trim().toLowerCase()));

  const toCreate = RECOMMENDED_CATEGORIES.filter(
    (r) => !existingIds.has(r.id) && !existingNames.has(r.name.toLowerCase())
  );

  return { toCreate, skipCount: RECOMMENDED_CATEGORIES.length - toCreate.length };
}