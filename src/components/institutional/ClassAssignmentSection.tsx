import React, { useEffect, useMemo, useState } from 'react';
import { useUsers } from '../../hooks/useData';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { SectionCard, SectionHeader } from '../institutional/DesignSystem';
import { CheckCircle2, GraduationCap, Plus, Trash2, TriangleAlert, Users } from 'lucide-react';
import { ClassAssignment, User } from '../../types';
import { logError, userFacingError } from '../../lib/errorMessages';
import {
  DEPARTMENTS,
  SEMESTERS,
  academicYears,
  buildClassKey,
  classLabel,
  classTeacherCandidates,
  countStudentsPerClass,
  hasAssignmentErrors,
  parseUsnInput,
  planStudentLinking,
  resolveStudents,
  sortAssignments,
  validateAssignmentDraft,
} from '../../lib/classAssignments';

const CURRENT_YEAR = academicYears()[0];

/**
 * Administrator: assign Class Teachers to classes.
 *
 * A class is identified by department + semester + section + academic year, and
 * the record's id IS that key — assigning the same class twice updates it
 * instead of creating a duplicate. Linking students to the class is part of the
 * same atomic write, so a class can never exist without knowing who is in it.
 */
const ClassAssignmentSection: React.FC = () => {
  const { users } = useUsers();
  const { user } = useAuth();

  const [assignments, setAssignments] = useState<ClassAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [semester, setSemester] = useState<string>(SEMESTERS[5]);
  const [section, setSection] = useState('');
  const [academicYear, setAcademicYear] = useState(CURRENT_YEAR);
  const [teacherEmail, setTeacherEmail] = useState('');
  const [studentInput, setStudentInput] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const students = useMemo(() => users.filter((u) => u.role === 'STUDENT'), [users]);
  const teachers = useMemo(() => classTeacherCandidates(users), [users]);
  const classKey = buildClassKey({ department, semester, section, academicYear });

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setAssignments(sortAssignments(await api.listAllClassAssignments()));
    } catch (err) {
      logError('Class assignment load failed', err);
      setLoadError(userFacingError(err, 'Class assignments could not be loaded. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pre-select the only candidate when there is exactly one, to save a click.
  useEffect(() => {
    if (!teacherEmail && teachers.length === 1) setTeacherEmail(teachers[0].email);
  }, [teachers, teacherEmail]);

  const linked = useMemo(() => countStudentsPerClass(students), [students]);

  const selectedStudents = useMemo(() => resolveStudents(studentInput, students), [studentInput, students]);
  const plan = useMemo(() => planStudentLinking(selectedStudents, classKey), [selectedStudents, classKey]);

  const handleSave = async () => {
    const draft = { department, semester, section, academicYear, teacherEmail, studentInput };
    const found = validateAssignmentDraft(draft, { teachers, students });
    setErrors(found as Record<string, string | undefined>);
    if (hasAssignmentErrors(found)) return;

    const teacher = teachers.find((t) => t.email.toLowerCase() === teacherEmail.trim().toLowerCase());
    if (!teacher || !user) return;

    setSaving(true);
    setNotice(null);
    try {
      await api.saveClassAssignment({
        classKey,
        department,
        semester,
        section: section.trim().toUpperCase(),
        academicYear,
        label: classLabel({ department, semester, section, academicYear }),
        teacherId: teacher.id,
        teacherIdentifier: teacher.identifier,
        teacherName: teacher.fullName,
        assignedBy: user.fullName,
        studentIds: selectedStudents.map((s) => s.id),
      });

      setSection('');
      setStudentInput('');
      setNotice({
        tone: 'success',
        text: `Class assigned to ${teacher.fullName} with ${selectedStudents.length} student${
          selectedStudents.length === 1 ? '' : 's'
        } linked.`,
      });
      await load();
    } catch (err) {
      logError('Class assignment failed', err);
      setNotice({
        tone: 'error',
        text: userFacingError(err, 'The class assignment could not be saved. Nothing was changed — please try again.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (assignment: ClassAssignment) => {
    setSaving(true);
    setNotice(null);
    try {
      const studentIds = students.filter((s) => s.classKey === assignment.classKey).map((s) => s.id);
      await api.deleteClassAssignment(assignment.classKey, studentIds);
      setNotice({ tone: 'success', text: `${assignment.label} removed and its students unlinked.` });
      await load();
    } catch (err) {
      logError('Class assignment removal failed', err);
      setNotice({
        tone: 'error',
        text: userFacingError(err, 'The assignment could not be removed. Please try again.'),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard>
      <SectionHeader
        icon={GraduationCap}
        title="Class Teacher Assignments"
        subtitle="Assign a Class Teacher to a class for an academic year and link that class's students"
        badge={
          <span className="text-[10px] font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
            {assignments.length} ASSIGNED
          </span>
        }
      />

      <div className="p-5 space-y-4">
        {notice && (
          <div
            role="status"
            className={`p-2.5 rounded-[6px] border text-xs font-semibold flex items-start gap-2 ${
              notice.tone === 'error'
                ? 'bg-[#feeef0] dark:bg-[#3b1219]/60 border-[#fecdd3] dark:border-[#7f1d1d] text-[#7f1d1d] dark:text-[#fecaca]'
                : 'bg-[#edfdf7] dark:bg-[#064e3b]/30 border-[#bbf7d0] dark:border-[#065f46] text-[#087a69] dark:text-[#34d399]'
            }`}
          >
            {notice.tone === 'error' ? (
              <TriangleAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        {/* Existing assignments */}
        {loading ? (
          <p className="text-xs text-[#64748b] dark:text-[#a1a1aa]">Loading assignments…</p>
        ) : loadError ? (
          <div
            role="alert"
            className="p-3 rounded-[6px] bg-[#feeef0] dark:bg-[#3b1219]/60 border border-[#fecdd3] dark:border-[#7f1d1d] flex items-center justify-between gap-3"
          >
            <p className="text-xs text-[#7f1d1d] dark:text-[#fecaca]">{loadError}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="shrink-0 text-[11px] font-bold text-[#b91c1c] dark:text-[#fca5a5] underline hover:no-underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : assignments.length === 0 ? (
          <p className="text-xs text-[#64748b] dark:text-[#a1a1aa]">
            No classes assigned yet. Until a class is assigned, its teacher sees no students and no reports.
          </p>
        ) : (
          <ul className="divide-y divide-[#edf2f9] dark:divide-[#333333] border border-[#edf2f9] dark:border-[#333333] rounded-[6px]">
            {assignments.map((a) => (
              <li key={a.id} className="px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] truncate">{a.label}</p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] truncate">
                    {a.teacherName} · {linked[a.classKey] || 0} student
                    {(linked[a.classKey] || 0) === 1 ? '' : 's'} linked
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRemove(a)}
                  disabled={saving}
                  aria-label={`Remove ${a.label}`}
                  className="shrink-0 p-1.5 rounded-[4px] text-[#64748b] dark:text-[#a1a1aa] hover:text-[#dc2626] hover:bg-[#feeef0] dark:hover:bg-[#3b1219] disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* New assignment */}
        <div className="pt-3 border-t border-[#edf2f9] dark:border-[#2a2a2a] space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#08215c] dark:text-[#f1f5f9]">
            Assign a class
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label="Department" error={errors.department}>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className={inputClass(Boolean(errors.department))}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Semester" error={errors.semester}>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className={inputClass(Boolean(errors.semester))}
              >
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Section" error={errors.section}>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="e.g. A"
                className={inputClass(Boolean(errors.section))}
              />
            </Field>

            <Field label="Academic Year" error={errors.academicYear}>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className={inputClass(Boolean(errors.academicYear))}
              >
                {academicYears().map((y) => (
                  <option key={y} value={y}>
                    {y}-{String(Number(y) + 1).slice(-2)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Class Teacher" error={errors.teacher}>
            <select
              value={teacherEmail}
              onChange={(e) => setTeacherEmail(e.target.value)}
              className={inputClass(Boolean(errors.teacher))}
            >
              <option value="">Choose a teacher…</option>
              {teachers.map((t: User) => (
                <option key={t.id} value={t.email}>
                  {t.fullName} — {t.role === 'CLASS_TEACHER' ? 'Class Teacher' : 'Faculty'}
                  {t.identifier ? ` (${t.identifier})` : ''}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Students in this class" error={errors.students} hint="One USN per line, or separated by commas.">
            <textarea
              rows={3}
              value={studentInput}
              onChange={(e) => setStudentInput(e.target.value)}
              placeholder={'U03ZX24S0003\nU03ZX24S0014'}
              className={inputClass(Boolean(errors.students))}
            />
          </Field>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-[6px] bg-[#08215c] dark:bg-[#333333] text-white dark:text-[#202020] hover:bg-[#061845] dark:hover:bg-[#444444] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving…' : 'Assign Class'}</span>
            </button>
            <span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
              {parseUsnInput(studentInput).length} USN{parseUsnInput(studentInput).length === 1 ? '' : 's'} entered ·{' '}
              {selectedStudents.length} on the register
              {plan.movingBetweenClasses.length > 0 &&
                ` · ${plan.movingBetweenClasses.length} currently in another class and will move`}
            </span>
          </div>

          <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] leading-relaxed flex items-start gap-1.5">
            <Users className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            Assigning the same class again replaces the teacher rather than creating a second record. Linked students
            immediately become visible to that teacher on their dashboard, and existing reports about them become
            visible too.
          </p>
        </div>
      </div>
    </SectionCard>
  );
};

const inputClass = (hasError: boolean) =>
  `w-full text-xs p-2.5 rounded-[6px] border ${
    hasError
      ? 'border-[#dc2626] dark:border-[#7f1d1d]'
      : 'border-[#dbe3ef] dark:border-[#333333] focus:border-[#2563eb] dark:focus:border-[#3b82f6]'
  } bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f1f5f9]`;

const Field: React.FC<{
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}> = ({ label, error, hint, children }) => (
  <div className="space-y-1.5">
    <label className="block text-[11px] font-bold text-[#08215c] dark:text-[#f1f5f9] uppercase tracking-wider">
      {label}
    </label>
    {children}
    {error ? (
      <p role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
        {error}
      </p>
    ) : hint ? (
      <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">{hint}</p>
    ) : null}
  </div>
);

export { ClassAssignmentSection };