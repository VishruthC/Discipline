import { ParentMeeting } from '../types';
import { normaliseDay, todayDay } from './dates';

/**
 * One definition of a "pending" parent meeting, used by every dashboard and
 * by the Parent Meeting Outcomes report. Duplicating this rule is how a
 * dashboard ends up counting records the meetings screen does not show.
 *
 * Pending means no attendance has been recorded. A meeting with no date is
 * still pending — the parent has not been seen — but it is not "scheduled".
 */

export interface ParentMeetingSummary {
  total: number;
  attended: number;
  pending: number;
  scheduled: number;
  /** Pending meetings whose scheduled date has passed. */
  overdue: number;
  /** Follow-ups whose date has arrived or passed. */
  followUpDue: number;
}

export function isMeetingPending(meeting: ParentMeeting): boolean {
  return meeting.parentAttended !== true;
}

function isMeetingScheduled(meeting: ParentMeeting): boolean {
  return Boolean(normaliseDay(meeting.meetingDate));
}

/** A meeting that was due to happen and still has no attendance recorded. */
export function isMeetingOverdue(meeting: ParentMeeting, now: Date = new Date()): boolean {
  if (!isMeetingPending(meeting)) return false;
  const scheduled = normaliseDay(meeting.meetingDate);
  if (!scheduled) return false;
  return scheduled < todayDay(now);
}

/**
 * A follow-up is due once its date is today or earlier. It does not depend on
 * attendance: a follow-up can be scheduled after a meeting that did happen.
 */
export function isMeetingFollowUpDue(meeting: ParentMeeting, now: Date = new Date()): boolean {
  const followUp = normaliseDay(meeting.followUpDate);
  if (!followUp) return false;
  return followUp <= todayDay(now);
}

export function summariseParentMeetings(
  meetings: ParentMeeting[],
  now: Date = new Date()
): ParentMeetingSummary {
  const summary: ParentMeetingSummary = {
    total: meetings.length,
    attended: 0,
    pending: 0,
    scheduled: 0,
    overdue: 0,
    followUpDue: 0,
  };

  for (const meeting of meetings) {
    if (meeting.parentAttended === true) summary.attended += 1;
    if (isMeetingPending(meeting)) summary.pending += 1;
    if (isMeetingScheduled(meeting)) summary.scheduled += 1;
    if (isMeetingOverdue(meeting, now)) summary.overdue += 1;
    if (isMeetingFollowUpDue(meeting, now)) summary.followUpDue += 1;
  }

  return summary;
}
