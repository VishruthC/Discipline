import { ClassAssignment, User } from '../types';

/**
 * Class Teacher assignment logic.
 *
 * A "class" here is the triple department + semester + section, scoped to one
 * academic year — the unit a Class Teacher is actually responsible for. The
 * three values are normalised before use because they arrive from free-text
 * admin inputs and from records written at different times.
 */

export const DEPARTMENTS = ['BCA', 'BBA', 'BCom'] as const;

export const SEMESTERS = [
  '1st Semester',
  '2nd Semester',
  '3rd Semester',
  '4th Semester',
  '5th Semester',
  '6th Semester',
  '7th Semester',
  '8th Semester',
] as const;

/** Academic years are stored as the starting year, e.g. "2026" = 2026-27. */
export function academicYears(from = new Date().getFullYear() - 1, count = 4): string[] {
  return Array.from({ length: count }, (_, i) => String(from + i));
}

const slug = (value: string) =>
  value
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toUpperCase();

/**
 * Deterministic class key. The same class in the same year always produces the
 * same key, so re-assigning updates one record instead of creating duplicates.
 */
export function buildClassKey(input: {
  department: string;
  semester: string;
  section: string;
  academicYear: string;
}): string {
  return [input.department, input.semester, input.section, input.academicYear].map(slug).join('-');
}

export function classLabel(input: {
  department: string;
  semester: string;
  section: string;
  academicYear: string;
}): string {
  const year = /^\d{4}$/.test(input.academicYear.trim())
    ? `${input.academicYear.trim()}-${String(Number(input.academicYear.trim()) + 1).slice(-2)}`
    : input.academicYear.trim();
  return `${input.department.trim()} · ${input.semester.trim()} · Section ${input.section.trim()} · ${year}`;
}

export type AssignmentErrors = Partial<
  Record<'department' | 'semester' | 'section' | 'academicYear' | 'teacher' | 'students', string>
>;

export interface AssignmentDraft {
  department: string;
  semester: string;
  section: string;
  academicYear: string;
  teacherEmail: string;
  /** USNs to link to the class, one per line. */
  studentInput: string;
}

/** Known students, used to check that every pasted USN exists. */
export function validateAssignmentDraft(
  draft: AssignmentDraft,
  options: { teachers: User[]; students: User[] }
): AssignmentErrors {
  const errors: AssignmentErrors = {};

  if (!draft.department.trim()) errors.department = 'Choose the department.';
  if (!draft.semester.trim()) errors.semester = 'Choose the semester.';
  if (!draft.section.trim()) errors.section = 'Enter the section (for example A).';
  if (!/^\d{4}$/.test(draft.academicYear.trim())) {
    errors.academicYear = 'Enter the academic year as four digits, for example 2026.';
  }

  const email = draft.teacherEmail.trim().toLowerCase();
  const teacher = options.teachers.find((t) => t.email.toLowerCase() === email);
  if (!email) {
    errors.teacher = 'Choose the Class Teacher for this class.';
  } else if (!teacher) {
    errors.teacher = 'No staff account with that email address was found.';
  } else if (teacher.role !== 'CLASS_TEACHER' && teacher.role !== 'FACULTY') {
    errors.teacher = 'Only Class Teachers or Faculty can be assigned to a class.';
  }

  const usns = parseUsnInput(draft.studentInput);
  if (usns.length === 0) {
    errors.students = 'Enter at least one USN to link to this class.';
  } else {
    const known = new Map(options.students.map((s) => [(s.identifier || s.id).toUpperCase(), s]));
    const unknown = usns.filter((usn) => !known.has(usn));
    if (unknown.length > 0) {
      errors.students = `Not on the student register: ${unknown.slice(0, 5).join(', ')}${
        unknown.length > 5 ? ` and ${unknown.length - 5} more` : ''
      }.`;
    }
  }

  return errors;
}

export function hasAssignmentErrors(errors: AssignmentErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/** Splits pasted USNs: one per line or comma, ignoring blanks and duplicates. */
export function parseUsnInput(input: string): string[] {
  const seen = new Set<string>();
  for (const part of input.split(/[\n,;]+/)) {
    const usn = part.trim().toUpperCase();
    if (usn) seen.add(usn);
  }
  return Array.from(seen);
}

/** Resolves pasted USNs to real student records. Unknown USNs are dropped. */
export function resolveStudents(input: string, students: User[]): User[] {
  const byKey = new Map(students.map((s) => [(s.identifier || s.id).toUpperCase(), s]));
  return parseUsnInput(input)
    .map((usn) => byKey.get(usn))
    .filter((s): s is User => Boolean(s));
}

/**
 * Which students an assignment would move. Students already linked to this
 * class are left alone, and a student currently in another class is reported
 * so the administrator sees the change before it happens.
 */
export function planStudentLinking(
  students: User[],
  classKey: string
): { toLink: User[]; alreadyInClass: User[]; movingBetweenClasses: User[] } {
  const toLink: User[] = [];
  const alreadyInClass: User[] = [];
  const movingBetweenClasses: User[] = [];

  for (const s of students) {
    if (s.classKey === classKey) alreadyInClass.push(s);
    else {
      toLink.push(s);
      if (s.classKey) movingBetweenClasses.push(s);
    }
  }

  return { toLink, alreadyInClass, movingBetweenClasses };
}

export function countStudentsPerClass(students: User[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const s of students) {
    if (!s.classKey) continue;
    counts[s.classKey] = (counts[s.classKey] || 0) + 1;
  }
  return counts;
}

/** Staff who may hold a class assignment. */
export function classTeacherCandidates(users: User[]): User[] {
  return users
    .filter((u) => u.role === 'CLASS_TEACHER' || u.role === 'FACULTY')
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function sortAssignments(assignments: ClassAssignment[]): ClassAssignment[] {
  return [...assignments].sort((a, b) => a.label.localeCompare(b.label));
}