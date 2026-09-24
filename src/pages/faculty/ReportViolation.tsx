import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { mockCategories } from '../../lib/mockData';
import {
  searchStudentDirectory,
  StudentDirectoryRecord
} from '../../lib/studentDirectory';
import { useUsers, useCases } from '../../hooks/useData';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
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
  Search,
  Check,
  Sparkles,
  X,
  GraduationCap
} from 'lucide-react';

export default function ReportViolation() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { users } = useUsers();
  const { refresh: refreshCases } = useCases();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [studentUsn, setStudentUsn] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [department, setDepartment] = useState('BCA');
  const [semester, setSemester] = useState('6th Semester');
  const [categoryId, setCategoryId] = useState(mockCategories[0]?.id || 'cat-1');
  const [severity, setSeverity] = useState('MAJOR');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<{ name: string; size: string }[]>([]);

  // Search Predictions State
  const [predictions, setPredictions] = useState<StudentDirectoryRecord[]>([]);
  const [isPredictionsOpen, setIsPredictionsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(0);
  const [autoFilledStudent, setAutoFilledStudent] = useState<StudentDirectoryRecord | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Re-compute predictions when USN input changes
  useEffect(() => {
    if (!studentUsn.trim()) {
      setPredictions([]);
      setIsPredictionsOpen(false);
      return;
    }

    // Search against master student directory + dynamic users
    const matches = searchStudentDirectory(studentUsn, users);
    setPredictions(matches);
    setHighlightedIndex(0);
    setIsPredictionsOpen(matches.length > 0);
  }, [studentUsn, users]);

  // Handle outside clicks to close predictions
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsPredictionsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Apply auto-fill when a student record is selected
  const handleSelectStudent = (student: StudentDirectoryRecord) => {
    setStudentUsn(student.usn);
    setStudentId(student.id);
    setStudentName(student.fullName);
    setDepartment(student.department);
    setSemester(student.semester);
    setAutoFilledStudent(student);
    setIsPredictionsOpen(false);
  };

  const handleClearStudent = () => {
    setStudentUsn('');
    setStudentId('');
    setStudentName('');
    setDepartment('BCA');
    setSemester('6th Semester');
    setAutoFilledStudent(null);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Keyboard navigation for predictions
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isPredictionsOpen || predictions.length === 0) {
      // If user presses Tab or Enter and typed 2+ characters, check if we have a match
      if ((e.key === 'Enter' || e.key === 'Tab') && studentUsn.trim().length >= 2) {
        const matches = searchStudentDirectory(studentUsn, users);
        if (matches.length > 0) {
          e.preventDefault();
          handleSelectStudent(matches[0]);
        }
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < predictions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : predictions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (predictions[highlightedIndex]) {
        handleSelectStudent(predictions[highlightedIndex]);
      }
    } else if (e.key === 'Tab') {
      if (predictions[highlightedIndex]) {
        handleSelectStudent(predictions[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsPredictionsOpen(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files).map(f => ({
        name: f.name,
        size: `${(f.size / (1024 * 1024)).toFixed(1)} MB`
      }));
      setAttachedFiles(prev => [...prev, ...newFiles]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const generatedCaseId = `D-24/${Math.floor(120 + Math.random() * 880)}`;
      const selectedCategory = mockCategories.find((c) => c.id === categoryId);

      const newCasePayload = {
        id: generatedCaseId,
        studentId: studentId || `stu-${studentUsn.replace(/[^a-zA-Z0-9]/g, '')}`,
        studentName: studentName.trim() || 'Student Respondent',
        usn: studentUsn.trim(),
        department: department,
        semester: semester,
        reportedBy: user?.id || 'fac-001',
        reporterName: user?.fullName || 'Prof. Faculty Proctor',
        categoryId: categoryId,
        categoryName: selectedCategory?.name || 'Code of Conduct',
        violationClass: selectedCategory?.name.toUpperCase() || 'CONDUCT INFRACTION',
        violationTone: severity === 'CRITICAL' ? 'red' : severity === 'MAJOR' ? 'orange' : 'blue',
        severity: severity,
        status: 'REPORTED',
        incidentDate: incidentDate,
        location: location.trim(),
        description: description.trim(),
        repeatViolator: false,
        guardianNotified: true,
        guardianStatus: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        evidence: attachedFiles.map((f, idx) => ({
          id: `ev-${Date.now()}-${idx}`,
          caseId: generatedCaseId,
          uploadedBy: user?.id || 'fac-001',
          fileUrl: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=600&auto=format&fit=crop&q=80',
          fileName: f.name,
          fileType: f.name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
          context: 'REPORT' as const,
          createdAt: new Date().toISOString(),
        })),
      };

      try {
        await api.createCase(newCasePayload as any);
      } catch (err) {
        console.warn('Error during createCase:', err);
      }

      if (refreshCases) {
        await refreshCases();
      }

      setIsSubmitting(false);
      navigate('/faculty/reports');
    } catch (err) {
      console.error('Error submitting citation:', err);
      setIsSubmitting(false);
      navigate('/faculty/reports');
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
              {/* USN Input with Search Predictions */}
              <div className="space-y-1.5 relative">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="student-usn"
                    className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                  >
                    Student USN / Roll No. <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] font-medium text-[#2563eb] dark:text-[#F47B32] flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#2563eb] dark:text-[#F47B32]" />
                    Type last digits to search
                  </span>
                </div>

                <div className="relative">
                  <input
                    id="student-usn"
                    ref={inputRef}
                    type="text"
                    required
                    autoComplete="off"
                    value={studentUsn}
                    onChange={(e) => {
                      setStudentUsn(e.target.value);
                      if (autoFilledStudent && e.target.value !== autoFilledStudent.usn) {
                        setAutoFilledStudent(null);
                      }
                    }}
                    onFocus={() => {
                      if (studentUsn.trim().length > 0) {
                        const matches = searchStudentDirectory(studentUsn, users);
                        setPredictions(matches);
                        setIsPredictionsOpen(matches.length > 0);
                      }
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="Type USN or last digits (e.g. 084, 119, 045)"
                    className="w-full text-xs p-2.5 pr-8 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] font-mono tracking-tight"
                  />

                  {autoFilledStudent ? (
                    <button
                      type="button"
                      onClick={handleClearStudent}
                      title="Clear student selection"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <Search className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  )}
                </div>

                {/* PREDICTION DROPDOWN POPUP */}
                {isPredictionsOpen && predictions.length > 0 && (
                  <div
                    ref={dropdownRef}
                    className="absolute left-0 right-0 top-full mt-1 z-50 bg-white dark:bg-[#1f1f1f] border border-[#cbd5e1] dark:border-[#3d3d3d] rounded-[8px] shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150"
                  >
                    <div className="p-2 bg-[#f8fafc] dark:bg-[#252525] border-b border-[#e2e8f0] dark:border-[#333333] flex items-center justify-between text-[10px] font-bold text-[#475569] dark:text-[#a1a1aa] uppercase tracking-wider">
                      <span>Found Students ({predictions.length})</span>
                      <span className="text-[#2563eb] dark:text-[#60a5fa] font-normal normal-case">
                        ↑↓ to choose • ↵ to select
                      </span>
                    </div>

                    <div className="max-h-56 overflow-y-auto divide-y divide-[#f1f5f9] dark:divide-[#2d2d2d]">
                      {predictions.map((student, idx) => {
                        const isSelected = idx === highlightedIndex;
                        return (
                          <div
                            key={student.id + student.usn}
                            onClick={() => handleSelectStudent(student)}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            className={`p-2.5 text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'bg-[#eef4ff] dark:bg-[#2a2a2a] text-[#08215c] dark:text-white'
                                : 'hover:bg-[#f8fafc] dark:hover:bg-[#252525] text-[#334155] dark:text-[#d1d5db]'
                            }`}
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[#08215c] dark:text-[#93c5fd]">
                                  {student.usn}
                                </span>
                                <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-[#e2e8f0] dark:bg-[#383838] text-[#334155] dark:text-[#e2e8f0]">
                                  {student.department}
                                </span>
                              </div>
                              <p className="text-[11px] font-medium text-[#475569] dark:text-[#cbd5e1] truncate">
                                {student.fullName}
                              </p>
                            </div>

                            <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                              <span className="text-[10px] text-[#64748b] dark:text-[#a1a1aa]">
                                {student.semester}
                              </span>
                              <span className="text-[10px] font-bold text-[#2563eb] dark:text-[#60a5fa] flex items-center gap-0.5">
                                <span>Select</span>
                                <span>↵</span>
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Full Name Input (Auto-filled) */}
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
                      <Check className="w-3 h-3" /> Auto-filled
                    </span>
                  )}
                </div>
                <input
                  id="student-name"
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Julian Montgomery"
                  className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5]"
                />
              </div>

              {/* Academic Department (Auto-filled) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="dept"
                    className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                  >
                    Department <span className="text-red-500">*</span>
                  </label>
                  {autoFilledStudent && (
                    <span className="text-[10px] font-bold text-[#10b981] flex items-center gap-0.5">
                      <Check className="w-3 h-3" /> Auto-filled
                    </span>
                  )}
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

              {/* Semester (Auto-filled) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="sem"
                    className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                  >
                    Semester
                  </label>
                  {autoFilledStudent && (
                    <span className="text-[10px] font-bold text-[#10b981] flex items-center gap-0.5">
                      <Check className="w-3 h-3" /> Auto-filled
                    </span>
                  )}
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

            {/* VERIFIED ROSTER RECORD BANNER */}
            {autoFilledStudent && (
              <div className="p-3 rounded-[6px] bg-[#edfdf7] dark:bg-[#064e3b]/30 border border-[#bbf7d0] dark:border-[#065f46] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs animate-in fade-in duration-200">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#10b981] shrink-0" />
                  <div>
                    <span className="font-bold text-[#065f46] dark:text-[#34d399]">
                      Student Found:
                    </span>{' '}
                    <span className="text-[#08215c] dark:text-[#f5f5f5] font-medium">
                      {autoFilledStudent.fullName} ({autoFilledStudent.usn}) • {autoFilledStudent.department} • {autoFilledStudent.semester}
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
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] font-medium"
              >
                {mockCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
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
                placeholder="Describe what occurred, who was involved, and any witnesses or details..."
                className="w-full text-xs p-3 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] leading-relaxed"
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
                onChange={handleFileUpload}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
              <Upload className="w-8 h-8 text-[#F47B32] dark:text-[#F47B32] mx-auto mb-2 opacity-80" />
              <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5]">
                Click or drag files here to upload
              </p>
              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] mt-1">
                Supports photos (.jpg, .png) or documents (.pdf) up to 25MB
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
                      key={i}
                      className="flex items-center justify-between p-2.5 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#333333] text-xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd] shrink-0" />
                        <span className="font-medium text-[#08215c] dark:text-[#f5f5f5] truncate">{file.name}</span>
                      </div>
                      <span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] shrink-0">{file.size}</span>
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
          secondaryLabel="Cancel"
          onSecondaryClick={() => navigate('/faculty/reports')}
          statusText="REPORT INCIDENT"
        />
      </form>
    </div>
  );
}
