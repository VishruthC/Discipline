import { isFacultySeverity } from './facultyCases';
import { Evidence, ViolationCategory } from '../types';

/**
 * Validation rules for the Faculty "Report Student Violation" form.
 *
 * Kept out of the component so the same rules run on every submit attempt and
 * can be verified directly. Messages name the field and say what is wrong —
 * no invented institutional policy: only constraints the form itself already
 * implies (a report identifies a registered student, a category, a severity, a
 * real past date, and a description that is not blank).
 */

export type FieldErrors = Partial<Record<FieldName, string>>;

export type FieldName =
  | 'student'
  | 'studentName'
  | 'department'
  | 'semester'
  | 'category'
  | 'severity'
  | 'incidentDate'
  | 'location'
  | 'description'
  | 'witness'
  | 'remarks'
  | 'evidence';

/** Upper bounds that stop accidental oversized submissions. */
export const MAX_LENGTHS = {
  location: 160,
  description: 4000,
  witness: 200,
  remarks: 1000,
} as const;

/** Only images are accepted as evidence, up to 25MB — see lib/evidencePolicy. */

export interface EvidenceDraft {
  id: string;
  file: File;
  status: 'pending' | 'uploading' | 'uploaded' | 'failed';
  progress: number;
  error?: string;
  /** Stored evidence record — set once the file really is in the store. */
  record?: Evidence;
}

export interface ReportDraft {
  /** USN committed from a registered student record, or null when unresolved. */
  matchedUsn: string | null;
  studentName: string;
  department: string;
  semester: string;
  categoryId: string;
  severity: string;
  incidentDate: string;
  location: string;
  description: string;
  witness: string;
  remarks: string;
  evidence: EvidenceDraft[];
}

const isBlank = (v: string) => v.trim().length === 0;

/**
 * @param registeredUsns identifiers of real student records the reporter may
 *        file against (from the users collection) — an unmatched USN is never
 *        accepted as a valid student.
 */
export function validateReportDraft(
  draft: ReportDraft,
  options: { categories: ViolationCategory[]; registeredUsns: string[]; now?: Date }
): FieldErrors {
  const errors: FieldErrors = {};
  const now = options.now ?? new Date();

  // Student — must be a registered record, matched by identifier.
  if (!draft.matchedUsn) {
    errors.student = isBlank(draft.studentName)
      ? 'Select the student from the registered list by typing their USN.'
      : 'The entered USN does not match a registered student. Select the student from the search results.';
  }
  if (isBlank(draft.studentName)) {
    errors.studentName = 'Enter the student name as per college records.';
  }
  if (isBlank(draft.department)) errors.department = 'Select the department.';
  if (isBlank(draft.semester)) errors.semester = 'Select the semester.';

  // Violation category — must be an enabled category that actually loaded.
  const categoryExists = options.categories.some((c) => c.id === draft.categoryId);
  if (!draft.categoryId) errors.category = 'Select a violation category.';
  else if (!categoryExists) errors.category = 'That category is no longer available. Select another one.';

  // Severity — explicit, canonical value.
  if (!draft.severity) errors.severity = 'Select the severity of the incident.';
  else if (!isFacultySeverity(draft.severity)) errors.severity = 'Select a valid severity level.';

  // Incident date — required, a real date, and not in the future.
  if (isBlank(draft.incidentDate)) {
    errors.incidentDate = 'Enter the date the incident occurred.';
  } else {
    const parsed = new Date(`${draft.incidentDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      errors.incidentDate = 'Enter a valid date.';
    } else if (parsed.getTime() > new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) {
      errors.incidentDate = 'The incident date cannot be in the future.';
    }
  }

  if (isBlank(draft.location)) errors.location = 'Enter where the incident happened.';
  else if (draft.location.trim().length > MAX_LENGTHS.location) {
    errors.location = `Location must be ${MAX_LENGTHS.location} characters or fewer.`;
  }

  // Description — required, not whitespace-only.
  if (isBlank(draft.description)) {
    errors.description = 'Describe what happened — this field cannot be blank.';
  } else if (draft.description.trim().length > MAX_LENGTHS.description) {
    errors.description = `Description must be ${MAX_LENGTHS.description} characters or fewer.`;
  }

  // Optional fields — only length-checked, never made mandatory.
  if (draft.witness.trim().length > MAX_LENGTHS.witness) {
    errors.witness = `Witness must be ${MAX_LENGTHS.witness} characters or fewer.`;
  }
  if (draft.remarks.trim().length > MAX_LENGTHS.remarks) {
    errors.remarks = `Remarks must be ${MAX_LENGTHS.remarks} characters or fewer.`;
  }

  // Evidence — every attachment must have actually uploaded.
  const failed = draft.evidence.filter((e) => e.status === 'failed');
  if (failed.length > 0) {
    errors.evidence = `${failed.length} attachment${failed.length === 1 ? '' : 's'} failed to upload. Remove ${failed.length === 1 ? 'it' : 'them'} and try again, or submit without.`;
  }
  const stillUploading = draft.evidence.some((e) => e.status === 'uploading' || e.status === 'pending');
  if (stillUploading) {
    errors.evidence = 'Wait for the attachments to finish uploading.';
  }

  return errors;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/** First message, used for the summary line above the form. */
export function firstError(errors: FieldErrors): string | null {
  for (const message of Object.values(errors)) {
    if (message) return message;
  }
  return null;
}