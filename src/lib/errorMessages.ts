/**
 * User-facing error wording.
 *
 * Nothing from the database, storage or sign-in layer is ever shown to a
 * person raw. Engine messages carry status codes, internal field names,
 * collection paths and vendor jargon; they belong in the developer console,
 * not on a screen in front of a teacher, a student or an administrator.
 *
 * Rules of this module:
 *   • The raw message is NEVER returned.
 *   • A recognised failure class gets specific, plain wording.
 *   • Anything unrecognised falls back to the caller's own sentence, which is
 *     always written for a human.
 *   • No remediation commands, file names or SDK terminology appear anywhere.
 */

/**
 * Marker code attached to a failure the caller is allowed to branch on, so
 * screens can explain an access problem in their own words. It is an internal
 * value — never rendered — and it lives here with the rest of the vocabulary.
 */
export const PERMISSION_DENIED_CODE = 'firestore/permission-denied';

/** True when the platform refused the request for access reasons. */
export function isPermissionError(error: unknown): boolean {
  const code = errorCode(error);
  return code.includes('permission-denied') || code.includes('unauthenticated');
}

function errorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : '';
}

function errorText(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' ? message : '';
}

/**
 * @param error   the caught failure (never shown to the user)
 * @param fallback plain sentence written for the specific operation, used
 *               whenever the failure class is not recognised
 */
export function userFacingError(error: unknown, fallback: string): string {
  const code = errorCode(error);
  const text = `${code} ${errorText(error)}`;

  if (/permission-denied|not-authorized|forbidden/i.test(code)) {
    return 'You do not have access to this information. If you believe you should, ask an administrator to check your account access.';
  }
  if (/unauthenticated|auth\//i.test(code)) {
    return 'Your session has ended. Please sign in again and try once more.';
  }
  if (/unavailable|deadline-exceeded|network-request-failed|internal|aborted|timeout|timed out|could not be reached|fetch|ECONN/i.test(text)) {
    return 'We could not reach the record system just now. Check your connection and try again in a moment.';
  }
  if (/too-many-requests|resource-exhausted|quota/i.test(code)) {
    return 'Too many requests were sent at once. Please wait a moment and try again.';
  }
  if (/not-found|not found|no such/i.test(code)) {
    return 'That record no longer exists.';
  }

  return fallback;
}

/** Developer-facing detail. Safe for the console, never for the screen. */
export function logError(context: string, error: unknown): void {
  console.warn(`${context}:`, error);
}