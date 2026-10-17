import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { Case, User } from "../types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// A student must only ever see cases filed against them (RBAC: case:read_own).
// Ownership can be established via the student's doc id, identifier (USN) or full name.
export function isOwnCase(c: Case, user: User | null): boolean {
  if (!user) return false;
  const id = String(user.id || '').toLowerCase();
  const identifier = String(user.identifier || '').toLowerCase();
  const fullName = String(user.fullName || '').toLowerCase();

  const studentId = String(c.studentId || '').toLowerCase();
  const usn = String(c.usn || '').toLowerCase();
  const studentName = String(c.studentName || '').toLowerCase();

  return (
    (!!id && (studentId === id || usn === id)) ||
    (!!identifier && (studentId === identifier || usn === identifier)) ||
    (!!fullName && studentName === fullName)
  );
}
