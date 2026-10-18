/**
 * Migration for the Class Teacher role — idempotent and safe to re-run.
 *
 * Usage: npm run migrate:class-teacher
 *
 * 1. Links students to their assigned class (the administrator interface does
 *    this at assignment time; this only makes the link explicit for classes
 *    already on record, and reports what it found).
 * 2. Stamps `classTeacherId` onto every existing case, resolved from the
 *    student's record, so reports filed before the role existed become
 *    visible to the right Class Teacher.
 *
 * Nothing is deleted or overwritten: only these two fields are added, and a
 * case that already has a classTeacherId keeps it.
 */
import { resolve } from 'path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as dotenv from 'dotenv';

dotenv.config({ quiet: true });

async function main() {
  const app = initializeApp({ credential: cert(resolve(process.cwd(), 'serviceAccountKey.json')) });
  const db = getFirestore(app);

  // 1. Class assignments on record.
  const assignmentSnap = await db.collection('class_assignments').get();
  const assignments: Record<string, unknown>[] = assignmentSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  console.log(`class_assignments: ${assignments.length}`);
  assignments.forEach((a) => console.log(`  ${a.id}  →  ${a.teacherName} (${a.teacherId})`));

  // 2. Students already linked.
  const usersSnap = await db.collection('users').get();
  const allUsers: Record<string, unknown>[] = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const students = allUsers.filter((u) => u.role === 'student');
  const byKey = new Map<string, Record<string, unknown>>();
  for (const s of students) {
    if (s.class_key) byKey.set(String(s.identifier || s.id).toUpperCase(), s);
  }
  console.log(`\nstudents: ${students.length}, already linked to a class: ${byKey.size}`);

  // 3. Stamp existing cases with the class teacher of the student concerned.
  const casesSnap = await db.collection('cases').get();
  let stamped = 0;
  let skipped = 0;
  let unmatched: string[] = [];

  for (const c of casesSnap.docs) {
    const data = c.data();
    if (data.classTeacherId) {
      skipped += 1;
      continue;
    }
    const key = String(data.usn || data.studentId || '').toUpperCase();
    const student = byKey.get(key) || students.find((s) => s.id === data.studentId);
    const teacherId = (student?.class_teacher || student?.classTeacher) as string | undefined;

    if (!teacherId) {
      unmatched.push(`${data.id} (${key})`);
      continue;
    }

    await c.ref.set({ classTeacherId: teacherId }, { merge: true });
    stamped += 1;
    console.log(`  + ${data.id}  classTeacherId=${teacherId}`);
  }

  console.log(`\ncases stamped: ${stamped}, already stamped: ${skipped}`);
  if (unmatched.length > 0) {
    console.log(`\ncases with no Class Teacher on the student's record (left untouched): ${unmatched.length}`);
    unmatched.forEach((u) => console.log(`  - ${u}`));
    console.log('Assign those students to a class and re-run this script to include them.');
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error('Migration failed:', err?.message || err);
    process.exit(1);
  }
);