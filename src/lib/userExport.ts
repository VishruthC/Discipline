import { User } from '../types';
import { buildCsv } from './csv';

/**
 * CSV export of the institutional user directory.
 *
 * Columns mirror what the directory screen shows and edits, so a file exported
 * from here matches the page it came from rather than inventing its own view of
 * a person. One row per account — the directory can hold the same person twice
 * if a record exists under two keys, and an export must not double-count them.
 */

export const USER_CSV_HEADERS = [
  'Identifier / USN',
  'Full Name',
  'Email Address',
  'Role',
  'Status',
  'Section',
  'Class',
  'Department',
  'Contact',
  'Parent Name',
  'Parent Contact',
];

/** One row per account, keyed by record id so a person appears once. */
export function buildUsersCsv(users: User[]): string {
  const seen = new Set<string>();
  const rows: unknown[][] = [];

  for (const u of users) {
    if (!u || seen.has(u.id)) continue;
    seen.add(u.id);

    rows.push([
      u.identifier || u.id,
      u.fullName,
      u.email,
      u.role,
      u.status || 'ACTIVE',
      u.section,
      u.classKey,
      u.departmentId,
      u.contact,
      u.parentName,
      u.parentContact,
    ]);
  }

  return buildCsv(USER_CSV_HEADERS, rows);
}

/** How many accounts an export will contain. */
export function countExportable(users: User[]): number {
  return new Set(users.filter(Boolean).map((u) => u.id)).size;
}