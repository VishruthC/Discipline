import { CounsellingRecord } from '../types';
import { normaliseDay, todayDay } from './dates';

/**
 * One definition of a counselling follow-up, shared by the counsellor desk,
 * the records screen and the counselling report.
 *
 * A completed session has no outstanding follow-up, even if a date was left on
 * the record — the case is closed.
 */
export function isCounsellingFollowUpDue(
  record: CounsellingRecord,
  now: Date = new Date()
): boolean {
  if (record.status === 'COMPLETED') return false;
  const followUp = normaliseDay(record.followUpDate);
  if (!followUp) return false;
  return followUp <= todayDay(now);
}
