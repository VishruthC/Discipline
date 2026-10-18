import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useClassAssignments,
  useClassCases,
  useClassStudents,
  useClassTeacherOwnReports,
  useIdentityKeys,
} from '../../hooks/useClassTeacherData';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import { CaseDetailsModal } from '../../components/institutional/CaseDetailsModal';
import { SectionCard, SectionHeader, StatMetricCard, StatusBadge, ViolationBadge } from '../../components/institutional/DesignSystem';
import { AlertTriangle, CheckCircle2, FileText, GraduationCap, Plus, Search, ShieldAlert, Users } from 'lucide-react';
import { Case } from '../../types';
import { api } from '../../lib/api';
import { logError, userFacingError, isPermissionError } from '../../lib/errorMessages';
import {
  buildStudentRows,
  byIncidentDateDesc,
  countNeedsFollowUp,
  distinct,
  filterCases,
  filterStudentRows,
  observationsOf,
  severityLabel,
  statusLabel,
  formatDate,
  formatDateTime,
} from '../../lib/classTeacherCases';

const CASE_LIMIT = 25;

/**
 * Class Teacher desk.
 *
 * Scope is decided by the database, not this screen: the class records, the
 * students and the cases here are the ones the security rules return for this
 * teacher. Nothing belonging to another class, and no committee deliberation or
 * counselling record, is ever fetched or shown.
 */
export default function ClassTeacherDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { assignments, loading: assignmentsLoading, error: assignmentsError, refresh: refreshAssignments } =
    useClassAssignments();
  const { students, loading: studentsLoading, error: studentsError } = useClassStudents();
  const { cases: classCases, loading: casesLoading, error: casesError, refresh: refreshCases } = useClassCases();
  const { cases: ownReports, loading: reportsLoading, error: reportsError } = useClassTeacherOwnReports();

  const [studentSearch, setStudentSearch] = useState('');
  const [caseSearch, setCaseSearch] = useState('');
  const [selectedCase, setSelectedCase] = useState<Case | null>(null);
  const [actionNotice, setActionNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // The identities the database uses to scope this desk. Every count and list
  // below is filtered through them, so nothing outside this teacher's classes
  // could be shown even if a broader list were ever returned.
  const teacherKeys = useIdentityKeys();

  const studentRows = useMemo(
    () => buildStudentRows(students, classCases, teacherKeys),
    [students, classCases, teacherKeys]
  );
  const visibleStudents = useMemo(
    () => filterStudentRows(studentRows, studentSearch),
    [studentRows, studentSearch]
  );

  const classCaseList = useMemo(
    () => filterCases(byIncidentDateDesc(distinct(classCases)), caseSearch).slice(0, CASE_LIMIT),
    [classCases, caseSearch]
  );
  const ownReportList = useMemo(
    () => byIncidentDateDesc(distinct(ownReports)).slice(0, CASE_LIMIT),
    [ownReports]
  );

  const loading = assignmentsLoading || studentsLoading || casesLoading || reportsLoading;
  const error = assignmentsError || studentsError || casesError || reportsError;

  // Refresh everything this desk shows, so an observation or a status change is
  // reflected immediately.
  const refreshAll = async () => {
    await Promise.all([refreshAssignments?.(), refreshCases?.()]);
  };

  const handleAddObservation = async (c: Case, note: string) => {
    if (!user) return;
    try {
      await api.addClassTeacherObservation({
        caseId: c.id,
        authorId: user.id,
        authorName: user.fullName,
        note,
        existing: c.followUpNotes || [],
      });
      setActionNotice({ tone: 'success', text: `Observation added to case #${c.id}.` });
      await refreshAll();
      setSelectedCase((current) =>
        current && current.id === c.id
          ? {
              ...current,
              followUpNotes: [
                ...(current.followUpNotes || []),
                {
                  id: `pending-${Date.now()}`,
                  caseId: current.id,
                  authorId: user.id,
                  authorName: user.fullName,
                  note,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : current
      );
    } catch (err) {
      logError('Follow-up observation failed', err);
      setActionNotice({
        tone: 'error',
        text: userFacingError(err, 'That observation could not be recorded. Please try again.'),
      });
    }
  };

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <ErrorPanel
        message={
          isPermissionError(error)
            ? 'Your account is not currently able to read your class records. Nothing has been lost — an administrator needs to check your access and class assignment before these screens will work.'
            : 'We could not reach the record system just now. This is not an empty result — nothing is being reported as zero. Check your connection and try again.'
        }
      />
    );
  }

  const unassigned = assignments.length === 0;

  return (
    <div className="space-y-5">
      <header className="border-b border-[#dbe3ef] dark:border-[#333333] pb-4 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">My Classes</h1>
          <p className="text-xs text-[#556987] dark:text-[#a1a1aa] mt-1">
            The classes assigned to you, the students in them, and the reports concerning them.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/faculty/report')}
          className="inline-flex items-center gap-1.5 self-start px-3.5 py-1.5 rounded-[6px] bg-[#f47b32] hover:bg-[#ea6b20] text-white text-xs font-bold tracking-wide uppercase transition-colors shadow-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Report Incident</span>
        </button>
      </header>

      {actionNotice && (
        <div
          role="status"
          className={`p-2.5 rounded-[6px] border text-xs font-semibold flex items-center gap-2 ${
            actionNotice.tone === 'error'
              ? 'bg-[#feeef0] dark:bg-[#3b1219]/60 border-[#fecdd3] dark:border-[#7f1d1d] text-[#7f1d1d] dark:text-[#fecaca]'
              : 'bg-[#edfdf7] dark:bg-[#064e3b]/30 border-[#bbf7d0] dark:border-[#065f46] text-[#087a69] dark:text-[#34d399]'
          }`}
        >
          {actionNotice.tone === 'error' ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{actionNotice.text}</span>
        </div>
      )}

      {/* SUMMARY */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatMetricCard
          label="ASSIGNED CLASSES"
          value={String(assignments.length).padStart(2, '0')}
          badge={assignments.length > 0 ? <StatusBadge variant="watchlist">ACTIVE</StatusBadge> : <StatusBadge variant="neutral">NONE</StatusBadge>}
          subtitle="Classes held for this academic year"
          subBadge="CLASS"
          icon={GraduationCap}
          iconBg="bg-[#eef4ff] dark:bg-[#282828]"
          iconColor="text-[#08215c] dark:text-[#93c5fd]"
        />
        <StatMetricCard
          label="MY STUDENTS"
          value={String(studentRows.length).padStart(2, '0')}
          badge={<StatusBadge variant="verified">ON REGISTER</StatusBadge>}
          subtitle="Students in your assigned classes"
          subBadge="STUDENTS"
          icon={Users}
          iconBg="bg-[#fff1e7] dark:bg-[#fff1e7]/10"
          iconColor="text-[#f47b32]"
        />
        <StatMetricCard
          label="NEEDS FOLLOW-UP"
          value={String(countNeedsFollowUp(classCases, teacherKeys)).padStart(2, '0')}
          badge={
            countNeedsFollowUp(classCases, teacherKeys) > 0 ? (
              <StatusBadge variant="pending">OPEN</StatusBadge>
            ) : (
              <StatusBadge variant="verified">ALL CLEAR</StatusBadge>
            )
          }
          subtitle="Open reports about your students"
          subBadge="FOLLOW UP"
          icon={ShieldAlert}
          iconBg="bg-[#feeef0] dark:bg-[#feeef0]/10"
          iconColor="text-[#dc2626] dark:text-[#f87171]"
        />
      </div>

      {unassigned ? (
        <SectionCard>
          <div className="p-10 text-center space-y-3">
            <GraduationCap className="w-8 h-8 text-[#64748b] dark:text-[#71717a] mx-auto" />
            <p className="text-sm font-semibold text-[#08215c] dark:text-[#f5f5f5]">
              No classes are assigned to you yet
            </p>
            <p className="text-xs text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto leading-relaxed">
              A Class Teacher sees only the students and reports of the classes an administrator assigns to them. Once
              your class is assigned it will appear here with its students and any reports concerning them.
            </p>
            <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
              You can still file an incident report about any registered student.
            </p>
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={() => navigate('/faculty/report')}
                className="px-3.5 py-1.5 text-xs font-bold rounded-[6px] bg-[#f47b32] hover:bg-[#ea6b20] text-white uppercase tracking-wide transition-colors cursor-pointer"
              >
                Report Incident
              </button>
            </div>
          </div>
        </SectionCard>
      ) : (
        <>
          {/* ASSIGNED CLASSES */}
          <SectionCard>
            <SectionHeader
              icon={GraduationCap}
              title="Assigned Classes"
              badge={
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#a1a1aa] bg-[#f1f5f9] dark:bg-[#262626] px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838]">
                  {assignments.length} ASSIGNED
                </span>
              }
            />
            <ul className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
              {assignments.map((a) => {
                const count = studentRows.filter((s) => s.classKey === a.classKey).length;
                return (
                  <li
                    key={a.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] truncate">{a.label}</p>
                      <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
                        Assigned to {a.teacherName} on {formatDate(a.assignedAt)}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-[#08215c] dark:text-[#93c5fd] shrink-0">
                      {count} student{count === 1 ? '' : 's'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </SectionCard>

          {/* STUDENT DIRECTORY */}
          <SectionCard>
            <SectionHeader
              icon={Users}
              title="Student Directory"
              action={
                <span className="text-xs text-[#64748b] dark:text-[#a1a1aa] font-medium">
                  {visibleStudents.length} of {studentRows.length}
                </span>
              }
            />
            <div className="p-4 space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748b] dark:text-[#a1a1aa] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search your students by name, USN or email…"
                  aria-label="Search your students"
                  className="w-full text-xs pl-8 pr-3 py-2 bg-[#f8fafc] dark:bg-[#282828] border border-[#e2e8f0] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] rounded-[6px] outline-none text-[#08215c] dark:text-[#f5f5f5] placeholder:text-[#64748b] dark:placeholder:text-[#71717a]"
                />
              </div>

              {studentRows.length === 0 ? (
                <EmptyNote>No students are linked to your classes yet.</EmptyNote>
              ) : visibleStudents.length === 0 ? (
                <EmptyNote>No student matches “{studentSearch}”. They may be in a different class.</EmptyNote>
              ) : (
                <ul className="divide-y divide-[#edf2f9] dark:divide-[#333333] border border-[#edf2f9] dark:border-[#333333] rounded-[6px]">
                  {visibleStudents.map((s) => (
                    <li key={s.id} className="px-3 py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] truncate">{s.fullName}</p>
                        <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] truncate">
                          {s.usn}
                          {s.email ? ` • ${s.email}` : ''}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          s.openCases > 0 ? 'text-[#b45309] dark:text-amber-400' : 'text-[#64748b] dark:text-[#a1a1aa]'
                        }`}
                      >
                        {s.openCases > 0 ? `${s.openCases} open` : 'No open reports'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </SectionCard>

          {/* REPORTS ABOUT MY STUDENTS */}
          <SectionCard>
            <SectionHeader
              icon={ShieldAlert}
              title="Reports Concerning My Students"
              action={
                <span className="text-xs text-[#64748b] dark:text-[#a1a1aa] font-medium">{classCaseList.length}</span>
              }
            />
            <div className="p-4 space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748b] dark:text-[#a1a1aa] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={caseSearch}
                  onChange={(e) => setCaseSearch(e.target.value)}
                  placeholder="Search by case ID, student, USN or violation…"
                  aria-label="Search reports about your students"
                  className="w-full text-xs pl-8 pr-3 py-2 bg-[#f8fafc] dark:bg-[#282828] border border-[#e2e8f0] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] rounded-[6px] outline-none text-[#08215c] dark:text-[#f5f5f5] placeholder:text-[#64748b] dark:placeholder:text-[#71717a]"
                />
              </div>

              {classCases.length === 0 ? (
                <EmptyNote>
                  No reports concern your students yet. Reports filed by any member of staff about them appear here.
                </EmptyNote>
              ) : classCaseList.length === 0 ? (
                <EmptyNote>No report matches “{caseSearch}”.</EmptyNote>
              ) : (
                <CaseList cases={classCaseList} onOpen={setSelectedCase} showClassTeacherAction />
              )}
            </div>
          </SectionCard>

          {/* MY REPORTS */}
          <SectionCard>
            <SectionHeader
              icon={FileText}
              title="Reports I Filed"
              action={
                <span className="text-xs text-[#64748b] dark:text-[#a1a1aa] font-medium">{ownReportList.length}</span>
              }
            />
            <div className="p-4">
              {ownReports.length === 0 ? (
                <EmptyNote>
                  You have not filed any incident reports. Reports you file are tracked here from submission through the
                  committee's decision.
                </EmptyNote>
              ) : (
                <CaseList cases={ownReportList} onOpen={setSelectedCase} />
              )}
            </div>
          </SectionCard>
        </>
      )}

      {selectedCase && (
        <ClassTeacherCaseDialog
          caseData={selectedCase}
          onClose={() => setSelectedCase(null)}
          onAddObservation={(note) => handleAddObservation(selectedCase, note)}
        />
      )}
    </div>
  );
}

function CaseList({
  cases,
  onOpen,
  showClassTeacherAction = false,
}: {
  cases: Case[];
  onOpen: (c: Case) => void;
  showClassTeacherAction?: boolean;
}) {
  return (
    <ul className="divide-y divide-[#edf2f9] dark:divide-[#333333] border border-[#edf2f9] dark:border-[#333333] rounded-[6px]">
      {cases.map((c) => (
        <li key={c.id}>
          <button
            type="button"
            onClick={() => onOpen(c)}
            className="w-full text-left px-3 py-2.5 hover:bg-[#f8fafc] dark:hover:bg-[#202020] transition-colors cursor-pointer"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] truncate">
                  {c.studentName || 'Student'}
                  <span className="font-normal text-[#64748b] dark:text-[#a1a1aa]"> · {c.usn || c.studentId}</span>
                </p>
                <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] truncate">
                  Case #{c.id} · {formatDate(c.incidentDate)} · reported by {c.reporterName || 'staff'}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <StatusBadge variant={c.status === 'RESOLVED' ? 'verified' : 'watchlist'}>
                  {statusLabel(c.status)}
                </StatusBadge>
                <span className="text-[10px] text-[#64748b] dark:text-[#a1a1aa]">
                  {severityLabel(c.severity)}
                  {showClassTeacherAction && (c.followUpNotes?.length || 0) > 0
                    ? ` · ${c.followUpNotes!.length} observation${c.followUpNotes!.length === 1 ? '' : 's'}`
                    : ''}
                </span>
              </div>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-xs text-[#64748b] dark:text-[#a1a1aa] leading-relaxed">{children}</p>;
}

function ErrorPanel({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="p-5 rounded-[8px] bg-[#feeef0] dark:bg-[#3b1219]/40 border border-[#fecdd3] dark:border-[#7f1d1d]"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[#dc2626] dark:text-[#f87171] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[#7f1d1d] dark:text-[#fecaca]">Your class records could not be loaded</h2>
          <p className="text-xs text-[#7f1d1d] dark:text-[#fecaca] leading-relaxed">{message}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Read-only case view for a Class Teacher, plus the one action they are
 * permitted: adding an observation. It deliberately omits every part of the
 * case the Committee treats as restricted.
 */
function ClassTeacherCaseDialog({
  caseData,
  onClose,
  onAddObservation,
}: {
  caseData: Case;
  onClose: () => void;
  onAddObservation: (note: string) => Promise<void>;
}) {
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const observations = observationsOf(caseData);

  const submit = async () => {
    if (!note.trim()) {
      setSaveError('Write what you observed before saving.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    await onAddObservation(note);
    setNote('');
    setSaving(false);
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ct-case-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
        onClick={onClose}
      >
        <div
          className="bg-white dark:bg-[#181818] border border-[#dbe3ef] dark:border-[#383838] rounded-[8px] shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-[#08215c] dark:text-[#f1f5f9]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020]">
            <div className="min-w-0">
              <h2 id="ct-case-title" className="text-sm font-bold truncate">
                Case #{caseData.id}
              </h2>
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                {caseData.studentName} · {caseData.usn || caseData.studentId}
              </p>
            </div>
            <StatusBadge variant={caseData.status === 'RESOLVED' ? 'verified' : 'watchlist'}>
              {statusLabel(caseData.status)}
            </StatusBadge>
          </div>

          <div className="p-6 overflow-y-auto space-y-5 text-xs leading-relaxed">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#f8fafc] dark:bg-[#282828] p-4 rounded-[6px] border border-[#e2e8f0] dark:border-[#383838]">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#64748b] dark:text-[#a1a1aa]">Violation</p>
                <div className="mt-1">
                  <ViolationBadge label={caseData.violationClass || caseData.categoryName || '—'} />
                </div>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#64748b] dark:text-[#a1a1aa]">Severity</p>
                <p className="font-semibold mt-1">{severityLabel(caseData.severity)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#64748b] dark:text-[#a1a1aa]">Incident date</p>
                <p className="font-semibold mt-1">
                  {formatDate(caseData.incidentDate)}
                  {caseData.incidentTime ? ` · ${caseData.incidentTime}` : ''}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#64748b] dark:text-[#a1a1aa]">Reported by</p>
                <p className="font-semibold mt-1 truncate">{caseData.reporterName || 'Staff'}</p>
              </div>
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] dark:text-[#a1a1aa] mb-1">
                Incident narrative
              </p>
              <p className="p-3 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#2a2a2a] whitespace-pre-wrap text-[#334155] dark:text-[#cbd5e1]">
                {caseData.description}
              </p>
            </div>

            {caseData.location && (
              <p className="text-[#334155] dark:text-[#cbd5e1]">
                <span className="font-semibold">Location:</span> {caseData.location}
              </p>
            )}

            {/* FOLLOW-UP TRAIL — append-only, written by the Class Teacher */}
            <div className="pt-3 border-t border-[#edf2f9] dark:border-[#333333]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] dark:text-[#a1a1aa] mb-2">
                Class Teacher observations
              </p>
              {observations.length === 0 ? (
                <p className="text-[#64748b] dark:text-[#a1a1aa]">
                  No observations recorded yet. Anything you add is kept permanently with your name and the time.
                </p>
              ) : (
                <ol className="space-y-2">
                  {observations.map((o) => (
                    <li key={o.id} className="p-2.5 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#333333]">
                      <p className="text-[#334155] dark:text-[#cbd5e1] whitespace-pre-wrap">{o.note}</p>
                      <p className="text-[10px] text-[#64748b] dark:text-[#a1a1aa] mt-1">
                        {o.authorName} · {formatDateTime(o.createdAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}

              <div className="mt-3 space-y-2">
                <label htmlFor="ct-observation" className="block text-[10px] font-bold uppercase tracking-wider text-[#64748b] dark:text-[#a1a1aa]">
                  Add an observation
                </label>
                <textarea
                  id="ct-observation"
                  rows={3}
                  value={note}
                  maxLength={1000}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="What did you see? Record facts only — this is not a decision."
                  aria-invalid={Boolean(saveError) || undefined}
                  aria-describedby={saveError ? 'ct-observation-error' : undefined}
                  className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f1f5f9] leading-relaxed"
                />
                {saveError && (
                  <p id="ct-observation-error" role="alert" className="text-[11px] text-[#b91c1c] dark:text-[#fca5a5]">
                    {saveError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void submit()}
                  disabled={saving}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-[6px] bg-[#08215c] dark:bg-[#333333] text-white dark:text-[#202020] hover:bg-[#061845] dark:hover:bg-[#444444] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {saving ? 'Saving…' : 'Add Observation'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end px-6 py-3.5 border-t border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] text-[#475569] dark:text-[#d4d4d8] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </>
  );
}