import { User } from '../types';

export interface StudentOption {
  id: string;
  usn: string;
  fullName: string;
  email?: string;
  section?: string;
  /** Department code from the registered record, when the record carries one. */
  department?: string;
  /** Class Teacher of the student, from the class-assignment record. */
  classTeacher?: string;
  contact?: string;
  parentName?: string;
  parentContact?: string;
  status?: string;
}

/**
 * Searches real student accounts (passed in from the users collection) by
 * USN digits, full USN, or name. Handles queries where users type only the
 * last few digits of the USN (e.g. "084"). No hardcoded directory: only
 * registered students supplied by the caller are searched, and only real
 * fields are returned.
 */
export function searchStudents(query: string, users: User[]): StudentOption[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];

  const numericOnly = trimmed.replace(/\D/g, '');

  return users
    .filter((u) => u.role === 'STUDENT' && u.identifier)
    .map((u) => ({
      id: u.id,
      usn: u.identifier as string,
      fullName: u.fullName,
      email: u.email,
      section: u.section,
      department: u.departmentId,
      classTeacher: u.classTeacher,
      contact: u.contact,
      parentName: u.parentName,
      parentContact: u.parentContact,
      status: u.status,
    }))
    .filter((s) => {
      const usnLower = s.usn.toLowerCase();
      const usnDigits = s.usn.replace(/\D/g, '');
      const nameLower = s.fullName.toLowerCase();

      // 1. Match trailing or embedded USN digits (e.g. typing "084")
      if (numericOnly.length >= 2) {
        if (usnDigits.endsWith(numericOnly)) return true;
        if (usnDigits.includes(numericOnly)) return true;
      }

      // 2. Exact or substring match on USN
      if (usnLower.includes(trimmed)) return true;

      // 3. Match on full name
      if (nameLower.includes(trimmed)) return true;

      return false;
    })
    .sort((a, b) => {
      const aDigits = a.usn.replace(/\D/g, '');
      const bDigits = b.usn.replace(/\D/g, '');

      if (numericOnly.length >= 2) {
        const aEndsWith = aDigits.endsWith(numericOnly);
        const bEndsWith = bDigits.endsWith(numericOnly);
        if (aEndsWith && !bEndsWith) return -1;
        if (!aEndsWith && bEndsWith) return 1;
      }

      const aUsnMatch = a.usn.toLowerCase().includes(trimmed);
      const bUsnMatch = b.usn.toLowerCase().includes(trimmed);
      if (aUsnMatch && !bUsnMatch) return -1;
      if (!aUsnMatch && bUsnMatch) return 1;

      return a.usn.localeCompare(b.usn);
    })
    .slice(0, 6);
}

/**
 * Resolves a USN input to a single registered student for auto-fill:
 * an exact (case-insensitive) identifier match wins; otherwise a lone
 * search result is accepted. Returns null when nothing conclusive matches —
 * callers must never guess a student's identity.
 */
export function matchStudentByUsn(query: string, users: User[]): StudentOption | null {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return null;

  const matches = searchStudents(query, users);
  const exact = matches.find((m) => m.usn.toLowerCase() === trimmed);
  if (exact) return exact;

  return matches.length === 1 ? matches[0] : null;
}
