import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUsers, useCategories } from '../../hooks/useData';
import { useFacultyCases } from '../../hooks/useFacultyCases';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { Evidence } from '../../types';
import { StudentOption } from '../../lib/studentSearch';
import { StudentUsnInput } from '../../components/common/StudentUsnInput';
import {
  SectionCard,
  SectionHeader,
  PrimaryActionBar,
} from '../../components/institutional/DesignSystem';
import { FACULTY_SEVERITIES } from '../../lib/facultyCases';
import { ACCEPTED_EVIDENCE_LABEL, ACCEPTED_EVIDENCE_TYPES, evidenceFileProblem } from '../../lib/evidencePolicy';
import { logError, userFacingError } from '../../lib/errorMessages';
import {
  EvidenceDraft,
  FieldErrors,
  FieldName,
  ReportDraft,
  firstError,
  hasErrors,
  validateReportDraft,
} from '../../lib/facultyValidation';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  FileCheck,
  FileText,
  Upload,
  User,
  X,
} from 'lucide-react';

const DEPARTMENTS = [
  { value: 'BCA', label: 'Bachelor of Computer Applications (BCA)' },
  { value: 'BBA', label: 'Bachelor of Business Administration (BBA)' },
  { value: 'BCom', label: 'Bachelor of Commerce (BCom)' },
];

const SEMESTERS = [
  '1st Semester',
  '2nd Semester',
  '3rd Semester',
  '4th Semester',
  '5th Semester',
  '6th Semester',
  '7th Semester',
  '8th Semester',
];

const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * Faculty — Report Student Violation.
 *
 * The reporter is taken from the authenticated session (never from a form
 * field), the student must be a registered record, the category must be an
 * enabled configured category, and success is only reported once Firestore has
 * confirmed the write. Every attachment is validated before it is sent and must
 * actually exist in storage before the incident record can reference it.
 */
export default function ReportViolation() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { users } = useUsers();
  const { categories, loading: categoriesLoading, error: categoriesError, refresh: refreshCategories } = useCategories();
  const { cases: myCases } = useFacultyCases();

  // Committee members and HODs may also file from this screen. "My Reports" is
  // the faculty/HOD list, so anyone else returns to their own desk.
  const reportsPath = user?.role === 'FACULTY' || user?.role === 'HOD' ? '/faculty/reports' : '/committee/dashboard';

  const [studentUsn, setStudentUsn] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0].value);
  const [semester, setSemester] = useState('6th Semester');
  const [categoryId, setCategoryId] = useState('');
  const [severity, setSeverity] = useState('');
  const [incidentDate, setIncidentDate] = useState(todayIso());
  const [incidentTime, setIncidentTime] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [witness, setWitness] = useState('');
  const [remarks, setRemarks] = useState('');
  const [evidence, setEvidence] = useState<EvidenceDraft[]>([]);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Object URLs for attachment previews. The map is kept in a ref so the
  // unmount cleanup revokes every URL exactly once — a cleanup that re-ran on
  // each change would revoke previews that are still on screen.
  const previewUrlsRef = useRef<Record<string, string>>({});
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // The committed registered student — the only accepted student identity.
  const [matchedStudent, setMatchedStudent] = useState<StudentOption | null>(null);

  const registeredUsns = useMemo(
    () => users.filter((u) => u.role === 'STUDENT' && u.identifier).map((u) => u.identifier as string),
    [users]
  );

  const isDirty =
    studentUsn.trim() !== '' ||
    categoryId !== '' ||
    severity !== '' ||
    location.trim() !== '' ||
    description.trim() !== '' ||
    witness.trim() !== '' ||
    remarks.trim() !== '' ||
    evidence.length > 0;

  // ── Student selection ────────────────────────────────────────────────
  const handleSelectStudent = (student: StudentOption) => {
    setStudentUsn(student.usn);
    setStudentId(student.id);
    setStudentName(student.fullName);
    setMatchedStudent(student);
    // Department comes from the student record when it is one the form offers.
    if (student.department) {
      const match = DEPARTMENTS.find(
        (d) => d.value.toLowerCase() === student.department!.toLowerCase()
      );
      if (match) setDepartment(match.value);
    }
    setFieldErrors((prev) => ({ ...prev, student: undefined, studentName: undefined }));
  };

  const handleClearStudent = () => {
    setStudentUsn('');
    setStudentId('');
    setStudentName('');
    setMatchedStudent(null);
    setFieldErrors((prev) => ({ ...prev, student: undefined, studentName: undefined }));
  };

  // ── Evidence selection ───────────────────────────────────────────────
  const handleFileSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const accepted: EvidenceDraft[] = [];
    const rejected: string[] = [];

    for (const file of files) {
      const problem = evidenceFileProblem(file);
      if (problem) {
        rejected.push(problem);
        continue;
      }
      accepted.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        status: 'pending',
        progress: 0,
      });
    }

    if (accepted.length > 0) {
      setEvidence((prev) => [...prev, ...accepted]);
      const added: Record<string, string> = {};
      for (const draft of accepted) {
        const url = URL.createObjectURL(draft.file);
        added[draft.id] = url;
        previewUrlsRef.current[draft.id] = url;
      }
      setPreviewUrls({ ...previewUrlsRef.current });
      setFieldErrors((prev) => ({ ...prev, evidence: undefined }));
    }

    if (rejected.length > 0) {
      setSubmitError(rejected.join(' '));
    } else {
      setSubmitError(null);
    }

    // Reset so selecting the same file again still fires a change event.
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveAttachment = (id: string) => {
    const url = previewUrlsRef.current[id];
    if (url) URL.revokeObjectURL(url);
    delete previewUrlsRef.current[id];
    setPreviewUrls({ ...previewUrlsRef.current });
    setEvidence((prev) => prev.filter((d) => d.id !== id));
  };

  // ── Navigation guard ─────────────────────────────────────────────────
  const leave = () => {
    if (isDirty) setShowCancelConfirm(true);
    else navigate(reportsPath);
  };

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const buildDraft = (): ReportDraft => ({
    matchedUsn: matchedStudent ? matchedStudent.usn : null,
    studentName: studentName.trim(),
    department,
    semester,
    categoryId,
    severity,
    incidentDate,
    location,
    description,
    witness,
    remarks,
    evidence,
  });

  const uploadPendingEvidence = async (caseId: string): Promise<Evidence[]> => {
    const records: Evidence[] = [];

    for (const draft of evidence) {
      // Already uploaded on an earlier (aborted) attempt — reuse it rather
      // than storing the same file twice.
      if (draft.status === 'uploaded' && draft.record) {
        records.push(draft.record);
        continue;
      }

      setEvidence((prev) =>
        prev.map((d) => (d.id === draft.id ? { ...d, status: 'uploading', progress: 0, error: undefined } : d))
      );

      try {
        const uploaded = await api.uploadEvidence(draft.file, caseId, user?.id ?? '', (percent) => {
          setEvidence((prev) => prev.map((d) => (d.id === draft.id ? { ...d, progress: percent } : d)));
        });
        records.push(uploaded);
        setEvidence((prev) =>
          prev.map((d) =>
            d.id === draft.id
              ? { ...d, status: 'uploaded', progress: 100, record: uploaded, error: undefined }
              : d
          )
        );
      } catch (err) {
        logError('Evidence upload failed', err);
        setEvidence((prev) =>
          prev.map((d) =>
            d.id === draft.id
              ? {
                  ...d,
                  status: 'failed',
                  error: 'This file could not be uploaded. Remove it and attach it again, or submit without it.',
                }
              : d
          )
        );
        throw new Error('ATTACHMENT_FAILED');
      }
    }

    return records;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Repeated clicks cannot start a second submission.
    if (isSubmitting) return;

    if (!user) {
      setSubmitError('Your session has expired. Please sign in again before submitting.');
      return;
    }
    if (categoriesLoading) {
      setSubmitError('Violation categories are still loading. Please wait a moment and try again.');
      return;
    }
    if (categoriesError) {
      setSubmitError('Violation categories could not be loaded, so this report cannot be filed yet. Please retry.');
      return;
    }

    const errors = validateReportDraft(buildDraft(), { categories, registeredUsns });
    setFieldErrors(errors);
    const summary = firstError(errors);
    if (hasErrors(errors)) {
      setSubmitError(summary);
      // Move focus to the first field that needs attention.
      const focusTargets: Partial<Record<FieldName, string>> = { student: 'student-usn' };
      const firstField = (Object.keys(errors) as FieldName[])[0];
      document.getElementById(focusTargets[firstField] ?? `field-${firstField}`)?.focus();
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    // Incident id: same institutional convention (prefix + fiscal year + short
    // numeric token). The random tail keeps two reports filed in the same
    // millisecond from resolving to the same record.
    let generatedCaseId = '';
    do {
      const tail = `${Date.now().toString().slice(-5)}${Math.floor(Math.random() * 1000)
        .toString()
        .padStart(3, '0')}`;
      generatedCaseId = `D-${String(new Date().getFullYear()).slice(-2)}/${tail}`;
    } while (myCases.some((c) => c.id === generatedCaseId));

    const selectedCategory = categories.find((c) => c.id === categoryId);
    if (!selectedCategory) {
      setSubmitError('The selected violation category is no longer available. Please pick another one.');
      setIsSubmitting(false);
      return;
    }

    try {
      const evidenceRecords = await uploadPendingEvidence(generatedCaseId);

      const newCasePayload = {
        id: generatedCaseId,
        studentId: studentId,
        studentName: matchedStudent ? matchedStudent.fullName : studentName.trim(),
        usn: studentUsn.trim(),
        department,
        semester,
        // Trusted context: the signed-in reporter, never a form field.
        reportedBy: user.id,
        reporterName: user.fullName,
        // The student's Class Teacher, taken from the registered record. This
        // is what lets that teacher see the report later — it is never chosen
        // by the person filing.
        classTeacherId: matchedStudent?.classTeacher || undefined,
        categoryId,
        categoryName: selectedCategory.name,
        violationClass: selectedCategory.name,
        violationTone:
          severity === 'CRITICAL' ? 'red' : severity === 'MAJOR' ? 'orange' : severity === 'MODERATE' ? 'blue' : 'gray',
        severity,
        status: 'REPORTED',
        incidentDate,
        incidentTime: incidentTime.trim() || undefined,
        location: location.trim(),
        description: description.trim(),
        witness: witness.trim() || undefined,
        remarks: remarks.trim() || undefined,
        repeatViolator: false,
        // The guardian has NOT been contacted at filing time. Notification is
        // decided later by the HOD during review.
        guardianNotified: false,
        guardianStatus: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        evidence: evidenceRecords,
      };

      // Persist and confirm. Success is only shown after the database has it.
      await api.createCaseConfirmed(newCasePayload as never);

      setIsSubmitting(false);
      setShowCancelConfirm(false);
      navigate(`${reportsPath}?filed=${encodeURIComponent(newCasePayload.id)}`);
    } catch (err) {
      // Entered information is preserved: nothing is reset on a failure.
      logError('Incident report submission failed', err);
      const attachmentFailed = (err as Error)?.message === 'ATTACHMENT_FAILED';

      setSubmitError(
        userFacingError(
          err,
          attachmentFailed
            ? 'One of the attachments could not be saved, so the report was not filed. Remove the attachment marked as failed and try again — everything else you entered has been kept.'
            : 'The report could not be saved, so nothing has been filed. Please try again — if it keeps failing, contact IT Support.'
        )
      );
      setIsSubmitting(false);
    }
  };

  const errorFor = (field: FieldName) => fieldErrors[field];

  return (
    <div className="max-w-4xl space-y-5 pb-12 animate-slide-up">
      <div>
        <button
          type="button"
          onClick={leave}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#F47B32] hover:text-[#2563eb] dark:hover:text-[#F47B32]/80 transition-colors mb-2 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#0b2568] dark:text-[#F47B32]" />
          <span>Back to Reports</span>
        </button>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
          <div>
            <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">
              Report Student Violation
            </h1>
            <p className="text-xs text-[#556987] dark:text-[#a1a1aa] mt-1">
              Record an incident you witnessed. This is an allegation — it is reviewed by the HOD and the Discipline
              Committee before any decision is made.
            </p>
          </div>
          <span className="text-xs font-bold text-[#08215c] dark:text-[#F47B32] bg-[#eef4ff] dark:bg-[#202020] px-2.5 py-1 rounded-[6px] border border-[#d6e3f8] dark:border-[#383833] shrink-0 self-start sm:self-auto">
            NEW REPORT
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* SECTION 1 — STUDENT */}
        <SectionCard>
          <SectionHeader
            icon={User}
            title="Student Information"
            badge={
              <span className="text-[10px] text-[#08215c] dark:text-[#F47B32] font-semibold">STUDENT DETAILS</span>
            }
          />

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="student-usn"
                  className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                >
                  Student USN / Roll No. <span className="text-red-500">*</span>
                </label>
                <StudentUsnInput
                  id="student-usn"
                  value={studentUsn}
                  users={users}
                  placeholder="Type USN or last digits (e.g. 084)"
                  required
                  showClear={Boolean(matchedStudent)}
                  onClear={handleClearStudent}
                  onValueChange={(v) => {
                    setStudentUsn(v);
                    // Editing the identifier invalidates the committed record —
                    // the report can never name one student and file against another.
                    if (matchedStudent && v !== matchedStudent.usn) {
                      setMatchedStudent(null);
                      setStudentId('');
                      setStudentName('');
                    }
                  }}
                  onSelect={handleSelectStudent}
                />
                {errorFor('student') && (
                  <p id="error-student" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                    {errorFor('student')}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="field-studentName"
                  className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                >
                  Student Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="field-studentName"
                  type="text"
                  required
                  readOnly={Boolean(matchedStudent)}
                  aria-invalid={Boolean(errorFor('studentName')) || undefined}
                  aria-describedby={errorFor('studentName') ? 'error-studentName' : undefined}
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder={matchedStudent ? '' : 'Select the registered student first'}
                  className={`w-full text-xs p-2.5 rounded-[6px] border ${
                    errorFor('studentName')
                      ? 'border-[#dc2626] dark:border-[#7f1d1d]'
                      : 'border-[#dbe3ef] dark:border-[#383833] focus:border-[#2563eb] dark:focus:border-[#3b82f6]'
                  } ${matchedStudent ? 'bg-[#f8fafc] dark:bg-[#202020]' : 'bg-white dark:bg-[#181818]'} outline-none text-[#08215c] dark:text-[#f5f5f5] disabled:opacity-60`}
                />
                {errorFor('studentName') ? (
                  <p id="error-studentName" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                    {errorFor('studentName')}
                  </p>
                ) : (
                  matchedStudent && (
                    <p className="text-[10px] text-[#64748b] dark:text-[#a1a1aa] flex items-center gap-1">
                      <Check className="w-3 h-3 text-[#10b981]" />
                      Taken from the registered record — edit the USN to change student.
                    </p>
                  )
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="field-department"
                  className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                >
                  Department <span className="text-red-500">*</span>
                </label>
                <select
                  id="field-department"
                  required
                  value={department}
                  aria-invalid={Boolean(errorFor('department')) || undefined}
                  aria-describedby={errorFor('department') ? 'error-department' : undefined}
                  onChange={(e) => setDepartment(e.target.value)}
                  className={`w-full text-xs p-2.5 rounded-[6px] border ${
                    errorFor('department')
                      ? 'border-[#dc2626] dark:border-[#7f1d1d]'
                      : 'border-[#dbe3ef] dark:border-[#383833] focus:border-[#2563eb] dark:focus:border-[#3b82f6]'
                  } bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] font-medium`}
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
                {errorFor('department') && (
                  <p id="error-department" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                    {errorFor('department')}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="field-semester"
                  className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                >
                  Semester <span className="text-red-500">*</span>
                </label>
                <select
                  id="field-semester"
                  required
                  value={semester}
                  aria-invalid={Boolean(errorFor('semester')) || undefined}
                  aria-describedby={errorFor('semester') ? 'error-semester' : undefined}
                  onChange={(e) => setSemester(e.target.value)}
                  className={`w-full text-xs p-2.5 rounded-[6px] border ${
                    errorFor('semester')
                      ? 'border-[#dc2626] dark:border-[#7f1d1d]'
                      : 'border-[#dbe3ef] dark:border-[#383833] focus:border-[#2563eb] dark:focus:border-[#3b82f6]'
                  } bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] font-medium`}
                >
                  {SEMESTERS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {errorFor('semester') && (
                  <p id="error-semester" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                    {errorFor('semester')}
                  </p>
                )}
              </div>
            </div>

            {matchedStudent && (
              <div className="p-3 rounded-[6px] bg-[#edfdf7] dark:bg-[#064e3b]/30 border border-[#bbf7d0] dark:border-[#065f46] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#10b981] shrink-0" />
                  <div>
                    <span className="font-bold text-[#065f46] dark:text-[#34d399]">Registered Student:</span>{' '}
                    <span className="text-[#08215c] dark:text-[#f5f5f5] font-medium">
                      {matchedStudent.fullName} ({matchedStudent.usn})
                      {matchedStudent.section ? ` • Section ${matchedStudent.section}` : ''}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearStudent}
                  className="text-[11px] font-bold text-[#065f46] dark:text-[#34d399] underline hover:no-underline self-end sm:self-auto cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>
            )}
          </div>
        </SectionCard>

        {/* SECTION 2 — VIOLATION DETAILS */}
        <SectionCard>
          <SectionHeader
            icon={AlertTriangle}
            title="Violation Details"
            badge={<span className="text-[10px] text-[#08215c] dark:text-[#F47B32] font-semibold">INCIDENT INFO</span>}
          />

          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* CATEGORY */}
            <div className="space-y-1.5">
              <label
                htmlFor="field-category"
                className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
              >
                Violation Category <span className="text-red-500">*</span>
              </label>
              <select
                id="field-category"
                required
                value={categoryId}
                disabled={categoriesLoading || Boolean(categoriesError)}
                aria-invalid={Boolean(errorFor('category')) || undefined}
                aria-describedby={errorFor('category') ? 'error-category' : undefined}
                onChange={(e) => setCategoryId(e.target.value)}
                className={`w-full text-xs p-2.5 rounded-[6px] border ${
                  errorFor('category')
                    ? 'border-[#dc2626] dark:border-[#7f1d1d]'
                    : 'border-[#dbe3ef] dark:border-[#383833] focus:border-[#2563eb] dark:focus:border-[#3b82f6]'
                } bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] font-medium disabled:opacity-60`}
              >
                <option value="" disabled>
                  {categoriesLoading
                    ? 'Loading categories…'
                    : categoriesError
                    ? 'Categories unavailable'
                    : categories.length === 0
                    ? 'No categories configured'
                    : 'Select a category'}
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              {categoriesLoading && (
                <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">Loading violation categories…</p>
              )}

              {!categoriesLoading && categoriesError && (
                <div
                  role="alert"
                  className="mt-1.5 p-2.5 rounded-[6px] bg-[#feeef0] dark:bg-[#3b1219]/60 border border-[#fecdd3] dark:border-[#7f1d1d] flex items-start justify-between gap-2"
                >
                  <p className="text-[11px] text-[#7f1d1d] dark:text-[#fecaca] leading-relaxed">
                    We couldn't load the violation categories. This is a loading problem, not a missing configuration.
                  </p>
                  <button
                    type="button"
                    onClick={() => refreshCategories?.()}
                    className="shrink-0 text-[11px] font-bold text-[#b91c1c] dark:text-[#fca5a5] underline hover:no-underline cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!categoriesLoading && !categoriesError && categories.length === 0 && (
                <p className="text-[11px] text-[#b45309] dark:text-amber-400 leading-relaxed">
                  No violation categories have been configured yet. An administrator adds them under Admin → Settings;
                  incidents cannot be reported until then.
                </p>
              )}

              {errorFor('category') && (
                <p id="error-category" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                  {errorFor('category')}
                </p>
              )}
            </div>

            {/* SEVERITY — document-defined levels, neutral placeholder */}
            <div className="space-y-1.5">
              <label
                htmlFor="field-severity"
                className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
              >
                Severity Level <span className="text-red-500">*</span>
              </label>
              <select
                id="field-severity"
                required
                value={severity}
                aria-invalid={Boolean(errorFor('severity')) || undefined}
                aria-describedby={errorFor('severity') ? 'error-severity' : 'hint-severity'}
                onChange={(e) => setSeverity(e.target.value)}
                className={`w-full text-xs p-2.5 rounded-[6px] border ${
                  errorFor('severity')
                    ? 'border-[#dc2626] dark:border-[#7f1d1d]'
                    : 'border-[#dbe3ef] dark:border-[#383833] focus:border-[#2563eb] dark:focus:border-[#3b82f6]'
                } bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] font-medium`}
              >
                <option value="">Select severity</option>
                {FACULTY_SEVERITIES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <p id="hint-severity" className="text-[10px] text-[#64748b] dark:text-[#a1a1aa] leading-relaxed">
                Severity records how serious the incident is. It does not decide any action — that is the Committee's
                decision.
              </p>
              {errorFor('severity') && (
                <p id="error-severity" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                  {errorFor('severity')}
                </p>
              )}
            </div>

            {/* DATE */}
            <div className="space-y-1.5">
              <label
                htmlFor="field-incidentDate"
                className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
              >
                Date of Incident <span className="text-red-500">*</span>
              </label>
              <input
                id="field-incidentDate"
                type="date"
                required
                max={todayIso()}
                value={incidentDate}
                aria-invalid={Boolean(errorFor('incidentDate')) || undefined}
                aria-describedby={errorFor('incidentDate') ? 'error-incidentDate' : undefined}
                onChange={(e) => setIncidentDate(e.target.value)}
                className={`w-full text-xs p-2.5 rounded-[6px] border ${
                  errorFor('incidentDate')
                    ? 'border-[#dc2626] dark:border-[#7f1d1d]'
                    : 'border-[#dbe3ef] dark:border-[#383833] focus:border-[#2563eb] dark:focus:border-[#3b82f6]'
                } bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]`}
              />
              {errorFor('incidentDate') && (
                <p id="error-incidentDate" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                  {errorFor('incidentDate')}
                </p>
              )}
            </div>

            {/* TIME */}
            <div className="space-y-1.5">
              <label
                htmlFor="field-time"
                className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
              >
                Time of Incident <span className="text-[10px] font-medium text-[#64748b]">(optional)</span>
              </label>
              <input
                id="field-time"
                type="time"
                value={incidentTime}
                onChange={(e) => setIncidentTime(e.target.value)}
                className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383833] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]"
              />
            </div>

            {/* LOCATION */}
            <div className="space-y-1.5">
              <label
                htmlFor="field-location"
                className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
              >
                Location / Room <span className="text-red-500">*</span>
              </label>
              <input
                id="field-location"
                type="text"
                required
                maxLength={160}
                value={location}
                aria-invalid={Boolean(errorFor('location')) || undefined}
                aria-describedby={errorFor('location') ? 'error-location' : undefined}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Room 304, Computer Lab 2, Library"
                className={`w-full text-xs p-2.5 rounded-[6px] border ${
                  errorFor('location')
                    ? 'border-[#dc2626] dark:border-[#7f1d1d]'
                    : 'border-[#dbe3ef] dark:border-[#383833] focus:border-[#2563eb] dark:focus:border-[#3b82f6]'
                } bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]`}
              />
              {errorFor('location') && (
                <p id="error-location" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                  {errorFor('location')}
                </p>
              )}
            </div>

            {/* DESCRIPTION */}
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="field-description"
                className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
              >
                What Happened? (Description) <span className="text-red-500">*</span>
              </label>
              <textarea
                id="field-description"
                rows={4}
                required
                maxLength={4000}
                value={description}
                aria-invalid={Boolean(errorFor('description')) || undefined}
                aria-describedby={errorFor('description') ? 'error-description' : 'hint-description'}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what occurred, when, and who was involved. Stick to what you observed."
                className={`w-full text-xs p-3 rounded-[6px] border ${
                  errorFor('description')
                    ? 'border-[#dc2626] dark:border-[#7f1d1d]'
                    : 'border-[#dbe3ef] dark:border-[#383833] focus:border-[#2563eb] dark:focus:border-[#3b82f6]'
                } bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] leading-relaxed`}
              />
              <div className="flex items-start justify-between gap-3">
                {errorFor('description') ? (
                  <p id="error-description" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                    {errorFor('description')}
                  </p>
                ) : (
                  <p id="hint-description" className="text-[10px] text-[#64748b] dark:text-[#a1a1aa]">
                    Stick to observable facts — the Committee decides, this is the record of what was seen.
                  </p>
                )}
                <span className="text-[10px] text-[#64748b] dark:text-[#a1a1aa] shrink-0 tabular-nums">
                  {description.trim().length}/4000
                </span>
              </div>
            </div>

            {/* WITNESS */}
            <div className="space-y-1.5">
              <label
                htmlFor="field-witness"
                className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
              >
                Witness <span className="text-[10px] font-medium text-[#64748b]">(optional)</span>
              </label>
              <input
                id="field-witness"
                type="text"
                maxLength={200}
                value={witness}
                aria-invalid={Boolean(errorFor('witness')) || undefined}
                aria-describedby={errorFor('witness') ? 'error-witness' : undefined}
                onChange={(e) => setWitness(e.target.value)}
                placeholder="Name of witness, if any"
                className={`w-full text-xs p-2.5 rounded-[6px] border ${
                  errorFor('witness')
                    ? 'border-[#dc2626] dark:border-[#7f1d1d]'
                    : 'border-[#dbe3ef] dark:border-[#383833] focus:border-[#2563eb] dark:focus:border-[#3b82f6]'
                } bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]`}
              />
              {errorFor('witness') && (
                <p id="error-witness" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                  {errorFor('witness')}
                </p>
              )}
            </div>

            {/* REMARKS */}
            <div className="space-y-1.5">
              <label
                htmlFor="field-remarks"
                className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
              >
                Remarks <span className="text-[10px] font-medium text-[#64748b]">(optional)</span>
              </label>
              <input
                id="field-remarks"
                type="text"
                maxLength={1000}
                value={remarks}
                aria-invalid={Boolean(errorFor('remarks')) || undefined}
                aria-describedby={errorFor('remarks') ? 'error-remarks' : undefined}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Anything else the reviewing staff should know"
                className={`w-full text-xs p-2.5 rounded-[6px] border ${
                  errorFor('remarks')
                    ? 'border-[#dc2626] dark:border-[#7f1d1d]'
                    : 'border-[#dbe3ef] dark:border-[#383833] focus:border-[#2563eb] dark:focus:border-[#3b82f6]'
                } bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]`}
              />
              {errorFor('remarks') && (
                <p id="error-remarks" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                  {errorFor('remarks')}
                </p>
              )}
            </div>
          </div>
        </SectionCard>

        {/* SECTION 3 — EVIDENCE */}
        <SectionCard>
          <SectionHeader
            icon={FileCheck}
            title="Attached Evidence & Photos"
            badge={<span className="text-[10px] text-[#08215c] dark:text-[#F47B32] font-semibold">ATTACHMENTS</span>}
          />

          <div className="p-5 space-y-4">
            <div className="border-2 border-dashed border-[#dbe3ef] dark:border-[#383833] hover:border-[#F47B32] dark:hover:border-[#F47B32] rounded-[8px] p-6 text-center bg-[#fafcff] dark:bg-[#181818] transition-colors relative cursor-pointer">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ACCEPTED_EVIDENCE_TYPES}
                aria-label="Attach evidence images"
                onChange={handleFileSelection}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
              <Upload className="w-8 h-8 text-[#F47B32] dark:text-[#F47B32] mx-auto mb-2 opacity-80" />
              <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5]">Click to attach images</p>
              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] mt-1">
                {ACCEPTED_EVIDENCE_LABEL}
              </p>
            </div>

            {evidence.length > 0 && (
              <div className="space-y-2 pt-2">
                <span className="text-[10px] font-bold uppercase text-[#556987] dark:text-[#a1a1aa]">
                  Attachments ({evidence.length})
                </span>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {evidence.map((draft) => (
                    <li
                      key={draft.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#333333] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {previewUrls[draft.id] ? (
                          <img
                            src={previewUrls[draft.id]}
                            alt=""
                            className="w-9 h-9 rounded-[4px] object-cover border border-[#e2e8f0] dark:border-[#383833] shrink-0"
                          />
                        ) : (
                          <FileText className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <span className="font-medium text-[#08215c] dark:text-[#f5f5f5] truncate block">
                            {draft.file.name}
                          </span>
                          <span className="text-[10px] text-[#64748b] dark:text-[#a1a1aa]">
                            {(draft.file.size / (1024 * 1024)).toFixed(1)} MB
                            {draft.status === 'uploading' && ` • uploading ${draft.progress}%`}
                            {draft.status === 'uploaded' && ' • stored'}
                            {draft.status === 'pending' && ' • ready'}
                            {draft.status === 'failed' && ' • upload failed'}
                          </span>
                          {draft.status === 'failed' && draft.error && (
                            <span className="text-[10px] text-[#b91c1c] dark:text-[#fca5a5] block">
                              {draft.error}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveAttachment(draft.id)}
                        disabled={draft.status === 'uploading'}
                        aria-label={`Remove ${draft.file.name}`}
                        className="shrink-0 p-1 rounded-[4px] text-[#64748b] dark:text-[#a1a1aa] hover:text-[#dc2626] hover:bg-[#feeef0] dark:hover:bg-[#3b1219] disabled:opacity-40 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {errorFor('evidence') && (
              <p id="error-evidence" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                {errorFor('evidence')}
              </p>
            )}
          </div>
        </SectionCard>

        <PrimaryActionBar
          primaryType="submit"
          primaryLabel="Submit Incident Report"
          primaryLoading={isSubmitting}
          primaryDisabled={
            categoriesLoading || Boolean(categoriesError) || categories.length === 0 || isSubmitting
          }
          secondaryLabel="Cancel"
          onSecondaryClick={leave}
          statusText="REPORT INCIDENT"
        />
      </form>

      {submitError && !fieldErrors.category && (
        <div
          role="alert"
          className="p-3 bg-[#feeef0] dark:bg-[#3b1219]/60 border border-[#fecdd3] dark:border-[#7f1d1d] rounded-[6px] flex items-start gap-2 text-xs font-semibold text-[#b91c1c] dark:text-[#f87171]"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      {/* UNSAVED WORK CONFIRMATION */}
      {showCancelConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discard-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setShowCancelConfirm(false)}
        >
          <div
            className="bg-white dark:bg-[#181818] border border-[#dbe3ef] dark:border-[#383833] rounded-[10px] shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-3">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-[8px] bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2
                    id="discard-title"
                    className="text-base font-bold text-[#08215c] dark:text-[#f1f5f9]"
                  >
                    Discard this report?
                  </h2>
                  <p className="text-xs text-[#556987] dark:text-[#94a3b8] leading-relaxed">
                    This report has not been submitted. Leaving now discards everything you have entered, including any
                    attachments that were uploaded.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-3.5 border-t border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020]">
              <button
                type="button"
                onClick={() => setShowCancelConfirm(false)}
                className="px-3.5 py-2 text-xs font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383833] bg-white dark:bg-[#181818] text-[#475569] dark:text-[#d4d4d8] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] transition-colors cursor-pointer"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCancelConfirm(false);
                  navigate(reportsPath);
                }}
                className="px-4 py-2 text-xs font-bold rounded-[6px] bg-[#dc2626] hover:bg-[#b91c1c] text-white transition-colors cursor-pointer shadow-xs"
              >
                Discard Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}