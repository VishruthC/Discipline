/**
 * Evidence file policy — the constraints an attachment must satisfy.
 *
 * Pure by design: no storage client, no environment access. Both the upload
 * boundary (lib/cloudinary.ts) and the form (lib/facultyValidation.ts) ask the
 * same questions here, so what the reporter is told and what the store accepts
 * can never disagree.
 */

/** The advertised evidence ceiling. */
export const MAX_EVIDENCE_BYTES = 25 * 1024 * 1024;

export const ACCEPTED_EVIDENCE_TYPES = 'image/jpeg,image/png,image/webp';

export const ACCEPTED_EVIDENCE_LABEL = 'JPG, PNG or WEBP images up to 25MB each';

/**
 * Returns a user-facing problem description, or null when the file is allowed.
 * Callers check this before an upload starts so nothing is sent and rejected.
 */
export function evidenceFileProblem(file: Pick<File, 'name' | 'type' | 'size'>): string | null {
  if (file.type && !file.type.startsWith('image/')) {
    return `"${file.name}" is not an image. Attach a JPG, PNG or WEBP file.`;
  }
  if (file.size > MAX_EVIDENCE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `"${file.name}" is ${mb} MB — the limit is 25 MB.`;
  }
  return null;
}

/** Throwing form, used at the storage boundary. */
export function validateEvidenceFile(file: Pick<File, 'name' | 'type' | 'size'>): void {
  const problem = evidenceFileProblem(file);
  if (problem) throw new Error(problem);
}