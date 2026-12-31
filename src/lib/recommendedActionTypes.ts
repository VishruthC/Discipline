import { DisciplinaryActionType } from '../types';

export type PlannedActionType = Pick<DisciplinaryActionType, 'id' | 'name' | 'description'>;

/**
 * The ten disciplinary action types an institution starts with. They are
 * created by `npm run seed:action-types` (idempotent) and can also be restored
 * from Admin → Settings. Existing entries are never overwritten.
 */
export const RECOMMENDED_ACTION_TYPES: PlannedActionType[] = [
  { id: 'warning', name: 'Warning' },
  { id: 'written-warning', name: 'Written Warning' },
  { id: 'strict-reprimand', name: 'Strict Reprimand' },
  { id: 'probation', name: 'Probation' },
  { id: 'suspension', name: 'Suspension' },
  { id: 'expulsion', name: 'Expulsion' },
  { id: 'community-service', name: 'Community Service' },
  { id: 'fine', name: 'Fine' },
  { id: 'parental-involvement', name: 'Parental Involvement' },
  { id: 'counselling-referral', name: 'Counselling Referral' },
];

export function planRecommendedActionTypes(
  existing: Pick<DisciplinaryActionType, 'id' | 'name'>[]
): { toCreate: PlannedActionType[]; skipCount: number } {
  const existingIds = new Set(existing.map((c) => c.id));
  const existingNames = new Set(existing.map((c) => (c.name || '').trim().toLowerCase()));

  const toCreate = RECOMMENDED_ACTION_TYPES.filter(
    (r) => !existingIds.has(r.id) && !existingNames.has(r.name.toLowerCase())
  );

  return { toCreate, skipCount: RECOMMENDED_ACTION_TYPES.length - toCreate.length };
}
