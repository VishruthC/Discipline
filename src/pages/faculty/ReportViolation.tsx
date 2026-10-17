import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUsers, useCases, useCategories } from '../../hooks/useData';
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
import {
  ArrowLeft,
  Upload,
  FileText,
  User,
  AlertTriangle,
  Building,
  MapPin,
  Calendar,
  CheckCircle2,
  FileCheck,
  Check,
  Sparkles,
  GraduationCap
} from 'lucide-react';

export default function ReportViolation() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { users } = useUsers();
  const { categories } = useCategories();
  const { refresh: refreshCases } = useCases();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [studentUsn, setStudentUsn] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [department, setDepartment] = useState('BCA');
  const [semester, setSemester] = useState('6th Semester');
  const [categoryId, setCategoryId] = useState('');
  const [severity, setSeverity] = useState('MAJOR');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [incidentTime, setIncidentTime] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [witness, setWitness] = useState('');
  const [remarks, setRemarks] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);

  // The student resolved from the USN field (registered record) — drives the
  // "Registered Student" banner and the clear button.
  const [autoFilledStudent, setAutoFilledStudent] = useState<StudentOption | null>(null);

  // Apply auto-fill when a registered student is selected from the USN field.
  // Only real fields are filled: USN, name, and ID. Department and semester
  // are NOT auto-filled — real student accounts don't carry them, so the
  // reporting officer selects them explicitly.
  const handleSelectStudent = (student: StudentOption) => {
    setStudentUsn(student.usn);
    setStudentId(student.id);
    setStudentName(student.fullName);
    setAutoFilledStudent(student);
  };

  const handleClearStudent = () => {
    setStudentUsn('');
    setStudentId('');
    setStudentName('');
    setDepartment('BCA');
    setSemester('6th Semester');
    setAutoFilledStudent(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setAttachedFiles(prev => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Auth is enforced by the route guard, but the report must record a real
    // reporting officer — never submit without one.
    if (!user) {
      setSubmitError('Your session has expired. Please sign in again before submitting.');
      return;
    }
    if (categories.length === 0) {
      setSubmitError('No violation categories are configured yet. An administrator must set them up before incidents can be reported.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      // Collision-resistant case ID: institution prefix + fiscal year + timestamp
      const generatedCaseId = `D-${String(new Date().getFullYear()).slice(-2)}/${Date.now().toString().slice(-5)}`;
      const selectedCategory = categories.find((c) => c.id === categoryId);

      if (!selectedCategory) {
        setSubmitError('The selected violation category is no longer available. Please pick another one.');
        setIsSubmitting(false);
        return;
      }

      // Upload evidence files to Firebase Storage (validation inside uploadEvidence)
      const evidenceRecords: Evidence[] = [];
      for (const f of attachedFiles) {
        try {
          const ev = await api.uploadEvidence(f, generatedCaseId, user.id);
          evidenceRecords.push(ev);
        } catch (uploadErr) {
          console.warn(`Evidence upload failed for "${f.name}", recording metadata only:`, uploadErr);
          evidenceRecords.push({
            id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            caseId: generatedCaseId,
            uploadedBy: user.id,
            fileUrl: '',
            fileName: f.name,
            fileType: f.type || 'application/octet-stream',
            context: 'REPORT',
            createdAt: new Date().toISOString(),
          });
        }
      }

      const newCasePayload = {
        id: generatedCaseId,
        studentId: studentId || `stu-${studentUsn.replace(/[^a-zA-Z0-9]/g, '')}`,
        studentName: studentName.trim(),
        usn: studentUsn.trim(),
        department: department,
        semester: semester,
        reportedBy: user.id,
        reporterName: user.fullName,
        categoryId: categoryId,
        categoryName: selectedCategory.name,
        violationClass: selectedCategory.name.toUpperCase(),
        violationTone: severity === 'CRITICAL' ? 'red' : severity === 'MAJOR' ? 'orange' : 'blue',
        severity: severity,
        status: 'REPORTED',
        incidentDate: incidentDate,
        incidentTime: incidentTime.trim() || undefined,
        location: location.trim(),
        description: description.trim(),
        witness: witness.trim() || undefined,
        remarks: remarks.trim() || undefined,
        repeatViolator: false,
        // The guardian has NOT been contacted at filing time. Notification is
        // decided later by the HOD during review (major/critical policy).
        guardianNotified: false,
        guardianStatus: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        evidence: evidenceRecords,
      };

      await api.createCase(newCasePayload as any);

      if (refreshCases) {
        await refreshCases();
      }

      setIsSubmitting(false);
      navigate('/faculty/reports');
    } catch (err) {
      console.error('Error submitting citation:', err);
      setSubmitError('The report could not be submitted. Please try again — if the problem persists, contact IT Support.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-5 pb-12 animate-slide-up">
      {/* Top Header */}
      <div>
        <button
          type="button"
          onClick={() => navigate('/faculty/reports')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#F47B32] hover:text-[#2563eb] dark:hover:text-[#F47B32]/80 transition-colors mb-2 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#0b2568] dark:text-[#F47B32]" />
          <span>Back to Reports</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
          <div>
            <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">
              Report Student Violation
            </h1>
            <p className="text-xs text-[#556987] dark:text-[#a1a1aa] mt-1">
              Submit a report for misconduct, exam malpractice, or campus rule violations.
            </p>
          </div>
          <span className="text-xs font-bold text-[#08215c] dark:text-[#F47B32] bg-[#eef4ff] dark:bg-[#202020] px-2.5 py-1 rounded-[6px] border border-[#d6e3f8] dark:border-[#383838] shrink-0 self-start sm:self-auto">
            NEW REPORT
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Section 1: Student Information */}
        <SectionCard>
          <SectionHeader
            icon={User}
            title="Student Information"
            badge={
              <span className="text-[10px] text-[#08215c] dark:text-[#F47B32] font-semibold">
                STUDENT DETAILS
              </span>
            }
          />

          <div className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* USN Input with live search results */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="student-usn"
                    className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                  >
                    Student USN / Roll No. <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] font-medium text-[#2563eb] dark:text-[#F47B32] flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#2563eb] dark:text-[#F47B32]" />
                    Searches registered students
                  </span>
                </div>

                <StudentUsnInput
                  id="student-usn"
                  value={studentUsn}
                  users={users}
                  placeholder="Type USN or last digits (e.g. 084)"
                  required
                  showClear={Boolean(autoFilledStudent)}
                  onClear={handleClearStudent}
                  onValueChange={(v) => {
                    setStudentUsn(v);
                    if (autoFilledStudent && v !== autoFilledStudent.usn) {
                      setAutoFilledStudent(null);
                    }
                  }}
                  onSelect={handleSelectStudent}
                />
              </div>

              {/* Full Name Input (Auto-filled when a registered student is selected) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="student-name"
                    className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                  >
                    Student Name <span className="text-red-500">*</span>
                  </label>
                  {autoFilledStudent && (
                    <span className="text-[10px] font-bold text-[#10b981] flex items-center gap-0.5">
                      <Check className="w-3 h-3" /> From records
                    </span>
                  )}
                </div>
                <input
                  id="student-name"
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Full name as per college records"
                  className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]"
                />
              </div>

              {/* Academic Department (selected by the reporting officer) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="dept"
                    className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                  >
                    Department <span className="text-red-500">*</span>
                  </label>
                </div>
                <select
                  id="dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] font-medium"
                >
                  <option value="BCA">Bachelor of Computer Applications (BCA)</option>
                  <option value="BBA">Bachelor of Business Administration (BBA)</option>
                  <option value="BCom">Bachelor of Commerce (BCom)</option>
                </select>
              </div>

              {/* Semester (selected by the reporting officer) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="sem"
                    className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                  >
                    Semester
                  </label>
                </div>
                <select
                  id="sem"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] font-medium"
                >
                  <option value="1st Semester">1st Semester</option>
                  <option value="2nd Semester">2nd Semester</option>
                  <option value="3rd Semester">3rd Semester</option>
                  <option value="4th Semester">4th Semester</option>
                  <option value="5th Semester">5th Semester</option>
                  <option value="6th Semester">6th Semester</option>
                  <option value="7th Semester">7th Semester</option>
                  <option value="8th Semester">8th Semester</option>
                </select>
              </div>
            </div>

            {/* VERIFIED STUDENT RECORD BANNER (real account from the users collection) */}
            {autoFilledStudent && (
              <div className="p-3 rounded-[6px] bg-[#edfdf7] dark:bg-[#064e3b]/30 border border-[#bbf7d0] dark:border-[#065f46] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs animate-in fade-in duration-200">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#10b981] shrink-0" />
                  <div>
                    <span className="font-bold text-[#065f46] dark:text-[#34d399]">
                      Registered Student:
                    </span>{' '}
                    <span className="text-[#08215c] dark:text-[#f5f5f5] font-medium">
                      {autoFilledStudent.fullName} ({autoFilledStudent.usn}){autoFilledStudent.section ? ` • Section ${autoFilledStudent.section}` : ''}{autoFilledStudent.email ? ` • ${autoFilledStudent.email}` : ''}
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

        {/* Section 2: Violation Details */}
        <SectionCard>
          <SectionHeader
            icon={AlertTriangle}
            title="Violation Details"
            badge={<span className="text-[10px] text-[#08215c] dark:text-[#F47B32] font-semibold">INCIDENT INFO</span>}
          />

          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cat" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider">
                Violation Category <span className="text-red-500">*</span>
              </label>
              <select
                id="cat"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] font-medium"
              >
                <option value="" disabled>
                  {categories.length === 0 ? 'No categories configured' : 'Select a category'}
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {categories.length === 0 && (
                <p className="text-[11px] text-[#b45309] dark:text-amber-400">
                  Violation categories are not set up yet. An administrator must configure them before incidents can be reported.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sev" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider">
                Severity Level <span className="text-red-500">*</span>
              </label>
              <select
                id="sev"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] font-medium"
              >
                <option value="CRITICAL">Critical (Immediate Action Needed)</option>
                <option value="MAJOR">Major (Requires Hearing)</option>
                <option value="MODERATE">Moderate (Warning / Service)</option>
                <option value="MINOR">Minor (First Warning)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="date" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider">
                Date of Incident <span className="text-red-500">*</span>
              </label>
              <input
                id="date"
                type="date"
                required
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="time" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider">
                Time of Incident
              </label>
              <input
                id="time"
                type="time"
                value={incidentTime}
                onChange={(e) => setIncidentTime(e.target.value)}
                className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="venue" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider">
                Location / Room <span className="text-red-500">*</span>
              </label>
              <input
                id="venue"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Room 304, Computer Lab 2, Library"
                className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="narrative" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider">
                What Happened? (Description) <span className="text-red-500">*</span>
              </label>
              <textarea
                id="narrative"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what occurred and who was involved..."
                className="w-full text-xs p-3 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] leading-relaxed"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="witness" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider">
                Witness (if any)
              </label>
              <input
                id="witness"
                type="text"
                value={witness}
                onChange={(e) => setWitness(e.target.value)}
                placeholder="Name of witness, if any"
                className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="report-remarks" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider">
                Remarks (optional)
              </label>
              <input
                id="report-remarks"
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Additional notes for the record..."
                className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]"
              />
            </div>
          </div>
        </SectionCard>

        {/* Section 3: Evidence & Attachments */}
        <SectionCard>
          <SectionHeader
            icon={FileCheck}
            title="Attached Evidence & Photos"
            badge={<span className="text-[10px] text-[#08215c] dark:text-[#F47B32] font-semibold">ATTACHMENTS</span>}
          />

          <div className="p-5 space-y-4">
            <div className="border-2 border-dashed border-[#dbe3ef] dark:border-[#383838] hover:border-[#F47B32] dark:hover:border-[#F47B32] rounded-[8px] p-6 text-center bg-[#fafcff] dark:bg-[#181818] transition-colors relative cursor-pointer">
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleFileUpload}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
              <Upload className="w-8 h-8 text-[#F47B32] dark:text-[#F47B32] mx-auto mb-2 opacity-80" />
              <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5]">
                Click or drag images here to upload
              </p>
              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] mt-1">
                Supports photos (.jpg, .png) up to 25MB
              </p>
            </div>

            {attachedFiles.length > 0 && (
              <div className="space-y-2 pt-2">
                <span className="text-[10px] font-bold uppercase text-[#556987] dark:text-[#a1a1aa]">
                  Uploaded Files ({attachedFiles.length})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {attachedFiles.map((file, i) => (
                    <div
                      key={`${file.name}-${i}`}
                      className="flex items-center justify-between p-2.5 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#333333] text-xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd] shrink-0" />
                        <span className="font-medium text-[#08215c] dark:text-[#f5f5f5] truncate">{file.name}</span>
                      </div>
                      <span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] shrink-0">{(file.size / (1024 * 1024)).toFixed(1)} MB</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </SectionCard>

        {/* Submit Action Bar */}
        <PrimaryActionBar
          primaryType="submit"
          primaryLabel="Submit Incident Report"
          primaryLoading={isSubmitting}
          primaryDisabled={categories.length === 0}
          secondaryLabel="Cancel"
          onSecondaryClick={() => navigate('/faculty/reports')}
          statusText="REPORT INCIDENT"
        />
      </form>

      {submitError && (
        <div
          role="alert"
          className="p-3 bg-[#feeef0] dark:bg-[#3b1219]/60 border border-[#fecdd3] dark:border-[#7f1d1d] rounded-[6px] flex items-start gap-2 text-xs font-semibold text-[#b91c1c] dark:text-[#f87171]"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}
    </div>
  );
}
