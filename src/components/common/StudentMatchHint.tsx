import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { StudentOption } from '../../lib/studentSearch';

/**
 * Inline confirmation shown when a USN input matches a registered student.
 * Surfaces the associated record data (name, email, section) so the officer
 * can confirm the right student was resolved — fields the form itself may
 * not collect.
 */
export const StudentMatchHint: React.FC<{ student: StudentOption | null }> = ({ student }) => {
  if (!student) return null;

  return (
    <p className="mt-1.5 text-[11px] text-[#065f46] dark:text-[#34d399] flex items-start gap-1.5 flex-wrap">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
      <span>
        Registered: <span className="font-bold">{student.fullName}</span>
        {student.email ? <span> • {student.email}</span> : null}
        {student.section ? <span> • Section {student.section}</span> : null}
      </span>
    </p>
  );
};
