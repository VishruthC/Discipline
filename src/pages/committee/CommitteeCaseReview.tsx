import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useCases, useActionTypes } from '../../hooks/useData';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { userFacingError } from '../../lib/errorMessages';
import { todayDay } from '../../lib/dates';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  MetadataItem,
  EvidenceCard,
  ResolutionOption,
  PrimaryActionBar,
} from '../../components/institutional/DesignSystem';
import {
  ArrowLeft,
  AlertTriangle,
  Calendar,
  MapPin,
  User,
  GraduationCap,
  FileText,
  Scale,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Send,
  Building,
  FileCheck
} from 'lucide-react';
import { CaseStatus } from '../../types';

export default function CommitteeCaseReview() {
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cases, loading, refresh } = useCases();
  const {
    actionTypes,
    error: actionTypesError,
    refresh: refreshActionTypes,
  } = useActionTypes();

  // Admins reach this page via /admin/cases/* — keep their navigation inside the admin section
  const isAdminView = user?.role === 'ADMIN';
  const backPath = isAdminView ? '/admin/cases' : '/committee/queue';
  const dashboardPath = isAdminView ? '/admin/dashboard' : '/committee/dashboard';

  const [selectedActionId, setSelectedActionId] = useState<string>('');
  const [committeeRemarks, setCommitteeRemarks] = useState<string>('');
  const [complianceDeadline, setComplianceDeadline] = useState<string>('');
  const [deadlineError, setDeadlineError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [selectedEvidenceUrl, setSelectedEvidenceUrl] = useState<string | null>(null);

  // Default to the first configured action type once taxonomy loads
  useEffect(() => {
    if (actionTypes.length > 0 && !actionTypes.some((a) => a.id === selectedActionId)) {
      setSelectedActionId(actionTypes[0].id);
    }
  }, [actionTypes, selectedActionId]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const rawId = params['*'] || params.id || location.pathname.split('/committee/queue/')[1] || '';
  const decodedId = decodeURIComponent(rawId);
  const caseData = cases.find(
    (c) => c.id === decodedId || c.id === rawId || c.id.toLowerCase() === decodedId.toLowerCase()
  );

  if (!caseData) {
    return (
      <div className="p-12 text-center space-y-4">
        <p className="text-sm font-bold text-[#08215c] dark:text-[#f1f5f9]">Case not found.</p>
        <button
          type="button"
          onClick={() => navigate(dashboardPath)}
          className="text-xs font-bold text-[#2563eb] dark:text-[#93c5fd] hover:underline"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const isResolved = caseData.status === 'RESOLVED';

  const handleExecuteResolution = async () => {
    const selectedAction = actionTypes.find((a) => a.id === selectedActionId);
    if (!selectedAction) return;

    if (complianceDeadline && complianceDeadline < todayDay()) {
      setDeadlineError('The compliance deadline cannot be earlier than today.');
      return;
    }
    setDeadlineError(null);
    setSubmitError(null);

    setIsSubmitting(true);

    try {
      await api.updateCase(caseData.id, {
        status: 'RESOLVED',
        resolvedAt: new Date().toISOString(),
        disciplinaryAction: {
          id: `act-${Date.now()}`,
          caseId: caseData.id,
          actionTypeId: selectedAction.id,
          actionTypeName: selectedAction.name,
          remarks: committeeRemarks.trim() || 'Discipline committee finalized the decision.',
          assignedBy: user?.fullName || user?.email || 'Discipline Committee',
          // A deadline is only recorded when the committee sets one. Follow-up
          // reports treat actions without a deadline as unmeasured, not as
          // overdue.
          ...(complianceDeadline ? { deadline: complianceDeadline } : {}),
          createdAt: new Date().toISOString(),
        }
      });
      if (refresh) {
        await refresh();
      }
    } catch (err) {
      console.error('Error executing disciplinary resolution:', err);
      setSubmitError(
        userFacingError(err, 'The decision could not be saved. Please try again.')
      );
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    navigate(backPath);
  };

  const getStatusBadge = (status: CaseStatus) => {
    switch (status) {
      case 'REPORTED':
      case 'AWAITING_STUDENT_RESPONSE':
        return <StatusBadge variant="watchlist">AWAITING STUDENT</StatusBadge>;
      case 'HOD_REVIEW':
        return <StatusBadge variant="pending">HOD REVIEW</StatusBadge>;
      case 'STUDENT_RESPONSE_SUBMITTED':
      case 'COMMITTEE_REVIEW':
        return <StatusBadge variant="urgent">READY FOR REVIEW</StatusBadge>;
      case 'RESOLVED':
        return <StatusBadge variant="verified">RESOLVED</StatusBadge>;
      default:
        return <StatusBadge variant="neutral">{status.replace(/_/g, ' ')}</StatusBadge>;
    }
  };

  return (
    <div className="max-w-5xl space-y-5 pb-12 animate-slide-up">
      {/* 1. TOP DOCKET NAVIGATION & HEADER */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => navigate(dashboardPath)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Cases</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#282828] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
                CASE #{caseData.id}
              </span>
              {getStatusBadge(caseData.status)}
              {caseData.repeatViolator && (
                <StatusBadge variant="urgent">REPEAT CASE</StatusBadge>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#08215c] dark:text-[#f1f5f9] tracking-tight">
              {caseData.studentName} — {caseData.violationClass || caseData.categoryName}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] text-[#556987] dark:text-[#94a3b8]">
              Reported on {new Date(caseData.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>
      </div>

      {/* 2. ALERT / VIOLATION BANNER */}
      <div className="p-3.5 rounded-[8px] bg-[#feeef0] dark:bg-red-950/30 border border-[#fecdd3] dark:border-red-900/50 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#991b1b] dark:text-red-400 shrink-0" />
          <div className="text-xs">
            <span className="font-bold text-[#991b1b] dark:text-red-300 uppercase tracking-wider mr-2">
              Violation:
            </span>
            <span className="text-[#881337] dark:red-200 font-semibold">
              {caseData.violationClass || caseData.categoryName} ({caseData.severity} Severity)
            </span>
          </div>
        </div>
        <span className="text-[10px] font-bold uppercase text-[#991b1b] dark:text-red-300 bg-white/70 dark:bg-red-900/40 px-2 py-0.5 rounded border border-[#fecdd3] dark:border-red-800 shrink-0">
          INCIDENT DETAILS
        </span>
      </div>

      {/* 3. INCIDENT STATEMENT & SUMMARY CARD */}
      <SectionCard>
        <SectionHeader
          icon={FileText}
          title="Incident Details"
          badge={
            <span className="text-[10px] font-semibold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#282828] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
              DETAILS
            </span>
          }
        />

        <div className="p-5 space-y-5">
          {/* Metadata 2-Column Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-[8px] bg-[#f8fafc] dark:bg-[#282828] border border-[#edf2f9] dark:border-[#333333]">
            <MetadataItem
              label="STUDENT USN"
              value={caseData.usn || caseData.studentId}
              icon={GraduationCap}
            />
            <MetadataItem
              label="DEPARTMENT & SEMESTER"
              value={`${caseData.department || 'General'}${caseData.semester ? ` (${caseData.semester})` : ''}`}
              icon={Building}
            />
            <MetadataItem
              label="LOCATION"
              value={caseData.locationDetail || caseData.location || 'Not specified'}
              icon={MapPin}
            />
            <MetadataItem
              label="REPORTED BY"
              value={caseData.reporterName || 'Faculty Member'}
              icon={User}
            />
          </div>

          {/* Statement narrative */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8] tracking-wider uppercase">
              Teacher's Incident Report
            </span>
            <div className="p-4 rounded-[8px] bg-white dark:bg-[#282828] border border-[#dbe3ef] dark:border-[#333333] text-xs text-[#08215c] dark:text-[#cbd5e1] leading-relaxed">
              {caseData.description}
            </div>
          </div>

          {/* Witness & report remarks (if recorded) */}
          {(caseData.witness || caseData.remarks) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {caseData.witness && (
                <div className="p-3 rounded-[8px] bg-[#f8fafc] dark:bg-[#282828] border border-[#dbe3ef] dark:border-[#333333] text-xs">
                  <span className="text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8] tracking-wider uppercase block mb-0.5">
                    Witness
                  </span>
                  <span className="text-[#08215c] dark:text-[#f1f5f9] font-medium">{caseData.witness}</span>
                </div>
              )}
              {caseData.remarks && (
                <div className="p-3 rounded-[8px] bg-[#f8fafc] dark:bg-[#282828] border border-[#dbe3ef] dark:border-[#333333] text-xs">
                  <span className="text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8] tracking-wider uppercase block mb-0.5">
                    Report Remarks
                  </span>
                  <span className="text-[#08215c] dark:text-[#f1f5f9]">{caseData.remarks}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </SectionCard>

      {/* 4. ATTACHED EVIDENCE RECORD */}
      {caseData.evidence && caseData.evidence.length > 0 && (
        <SectionCard>
          <SectionHeader
            icon={FileCheck}
            title="Attached Evidence & Photos"
            action={
              <span className="text-xs text-[#556987] dark:text-[#94a3b8] font-medium">
                {caseData.evidence.length} Files Attached
              </span>
            }
          />
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {caseData.evidence.map((ev) => (
              <EvidenceCard
                key={ev.id}
                fileName={ev.fileName}
                thumbnailUrl={ev.fileUrl.startsWith('http') ? ev.fileUrl : undefined}
                verified={Boolean(ev.fileUrl)}
                onView={ev.fileUrl ? () => setSelectedEvidenceUrl(ev.fileUrl) : undefined}
              />
            ))}
          </div>
        </SectionCard>
      )}

      {/* 5. HEARING REGISTRY & STUDENT RESPONSE */}
      <SectionCard>
        <SectionHeader
          icon={Scale}
          title="Hearing & Student Explanation"
          badge={
            caseData.hearingRoom ? (
              <StatusBadge variant="room">
                {caseData.hearingRoom}
              </StatusBadge>
            ) : undefined
          }
        />

        <div className="p-5 space-y-4">
          {/* Hearing metadata — only when a hearing has actually been scheduled */}
          {caseData.hearingScheduled ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-[8px] bg-[#f0f4fd] dark:bg-[#282828] border border-[#d6e3f8] dark:border-[#383838] text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#556987] dark:text-[#94a3b8] block">Hearing Time</span>
                <span className="font-bold text-[#08215c] dark:text-[#f1f5f9] mt-0.5 block">
                  {caseData.hearingScheduled}
                </span>
              </div>
              {caseData.hearingOfficer && (
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#556987] dark:text-[#94a3b8] block">Committee Reviewer</span>
                  <span className="font-semibold text-[#08215c] dark:text-[#cbd5e1] mt-0.5 block truncate">
                    {caseData.hearingOfficer}
                  </span>
                </div>
              )}
              <div>
                <span className="text-[10px] font-bold uppercase text-[#556987] dark:text-[#94a3b8] block">Session Status</span>
                <span className="font-bold text-[#087a69] dark:text-emerald-400 mt-0.5 block">
                  HEARING SCHEDULED
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-[8px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#333333] text-xs text-[#64748b] dark:text-[#94a3b8] flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0" />
              <span>No hearing has been scheduled for this case yet.</span>
            </div>
          )}

          {/* Student Statement */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8] tracking-wider uppercase">
                Student's Response
              </span>
              {caseData.studentResponse && (
                <span className="text-[10px] text-[#556987] dark:text-[#94a3b8]">
                  Submitted on: {new Date(caseData.studentResponse.submittedAt).toLocaleDateString()}
                </span>
              )}
            </div>

            {caseData.studentResponse ? (
              <div className="p-4 rounded-[8px] bg-[#eef4ff] dark:bg-[#282828] border border-[#cdddf8] dark:border-[#383838] text-xs text-[#08215c] dark:text-[#cbd5e1] leading-relaxed italic">
                "{caseData.studentResponse.explanation}"
              </div>
            ) : (
              <div className="p-4 rounded-[8px] bg-[#fff7ed] dark:bg-amber-950/30 border border-[#fed7aa] dark:border-amber-900/60 text-xs text-[#9a3412] dark:text-amber-300 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#ea580c] dark:text-amber-400 shrink-0" />
                <span>
                  The student has not submitted their explanation yet.
                </span>
              </div>
            )}
          </div>
        </div>
      </SectionCard>

      {/* 6. GUARDIAN COMMUNICATION LOG — derived from actual case state */}
      <SectionCard>
        <SectionHeader
          icon={Send}
          title="Parent Communication"
          badge={
            caseData.guardianNotified ? (
              <span className="text-[10px] font-semibold uppercase text-[#087a69] dark:text-emerald-300 bg-[#edfdf7] dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-[#bbf7d0] dark:border-emerald-800">
                PARENTS NOTIFIED
              </span>
            ) : (
              <span className="text-[10px] font-semibold uppercase text-[#64748b] dark:text-[#94a3b8] bg-[#f1f5f9] dark:bg-[#262626] px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838]">
                NOT NOTIFIED
              </span>
            )
          }
        />

        <div className="p-5 space-y-3">
          {caseData.guardianNotified ? (
            <div className="flex items-center justify-between p-3 rounded-[6px] bg-[#f8fafc] dark:bg-[#282828] border border-[#e2e8f0] dark:border-[#333333] text-xs">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-[#edfdf7] dark:bg-emerald-950/60 border border-[#bbf7d0] dark:border-emerald-800 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#087a69] dark:text-emerald-400" />
                </div>
                <div>
                  <p className="font-bold text-[#08215c] dark:text-[#f1f5f9]">Notice Sent to Parent / Guardian</p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Sent through official college channels</p>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase text-[#087a69] dark:text-emerald-300 bg-[#edfdf7] dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-[#bbf7d0] dark:border-emerald-800">
                {caseData.guardianStatus === 'acknowledged'
                  ? 'Acknowledged'
                  : caseData.guardianStatus === 'completed'
                  ? 'Completed'
                  : 'Pending'}
              </span>
            </div>
          ) : (
            <div className="p-3 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#333333] text-xs text-[#64748b] dark:text-[#94a3b8] flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                No guardian notification has been recorded for this case. Guardians are notified by the HOD for major and critical incidents.
              </span>
            </div>
          )}
        </div>
      </SectionCard>

      {/* 7. DISCIPLINARY RESOLUTION MATRIX */}
      {!isResolved && (
        <SectionCard>
          <SectionHeader
            icon={Scale}
            title="Choose Action / Decision"
            subtitle="Select the appropriate disciplinary action for this case"
          />

          <div className="p-5 space-y-4">
            {actionTypesError ? (
              <div role="alert" className="p-3.5 rounded-[6px] bg-[#fef2f2] dark:bg-red-950/30 border border-[#fecaca] dark:border-red-900/60 text-xs text-[#b91c1c] dark:text-red-300 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>The disciplinary action types could not be loaded, so no decision can be recorded.</span>
                </span>
                <button
                  type="button"
                  onClick={() => refreshActionTypes?.()}
                  className="shrink-0 font-bold underline hover:no-underline cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : actionTypes.length === 0 ? (
              <div className="p-3.5 rounded-[6px] bg-[#fff7ed] dark:bg-amber-950/30 border border-[#fed7aa] dark:border-amber-900/60 text-xs text-[#9a3412] dark:text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  No disciplinary action types are configured. An administrator must set them up before a decision can be recorded.
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {actionTypes.map((action) => (
                  <ResolutionOption
                    key={action.id}
                    title={action.name}
                    description={action.description}
                    selected={selectedActionId === action.id}
                    onSelect={() => setSelectedActionId(action.id)}
                  />
                ))}
              </div>
            )}

            {/* Committee remarks textarea */}
            <div className="space-y-1.5 pt-2">
              <label htmlFor="committee-remarks" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f1f5f9] uppercase tracking-wider">
                Committee Notes & Reason for Decision <span className="text-red-500">*</span>
              </label>
              <textarea
                id="committee-remarks"
                rows={3}
                value={committeeRemarks}
                onChange={(e) => setCommitteeRemarks(e.target.value)}
                placeholder="Explain the reason for this decision and any conditions for the student..."
                className="w-full text-xs p-3 rounded-[6px] border border-[#dbe3ef] dark:border-[#333333] focus:border-[#2563eb] bg-white dark:bg-[#282828] outline-none text-[#08215c] dark:text-[#f1f5f9] leading-relaxed"
              />
            </div>

            {/* Compliance deadline — the only field that makes follow-up
                reporting possible. Optional for decisions without a deadline. */}
            <div className="space-y-1.5">
              <label htmlFor="compliance-deadline" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f1f5f9] uppercase tracking-wider">
                Compliance Deadline <span className="text-[#64748b] dark:text-[#a1a1aa] normal-case font-medium">(optional)</span>
              </label>
              <input
                id="compliance-deadline"
                type="date"
                min={todayDay()}
                value={complianceDeadline}
                onChange={(e) => {
                  setComplianceDeadline(e.target.value);
                  setDeadlineError(null);
                }}
                className="w-full sm:w-56 text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#333333] focus:border-[#2563eb] bg-white dark:bg-[#282828] outline-none text-[#08215c] dark:text-[#f1f5f9]"
              />
              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] leading-relaxed">
                Set the date by which the student must complete this action. It is used in
                follow-up reporting; leave it blank if the decision has no deadline.
              </p>
              {deadlineError && (
                <p role="alert" className="text-[11px] font-semibold text-[#b91c1c] dark:text-[#f87171]">
                  {deadlineError}
                </p>
              )}
            </div>
          </div>
        </SectionCard>
      )}

      {/* RESOLVED VIEW IF ALREADY EXECUTED */}
      {isResolved && caseData.disciplinaryAction && (
        <SectionCard className="border-[#bbf7d0] dark:border-emerald-800 bg-[#edfdf7]/30 dark:bg-emerald-950/20">
          <SectionHeader
            icon={CheckCircle2}
            title="Disciplinary Decision"
            badge={<StatusBadge variant="verified">RESOLVED</StatusBadge>}
          />
          <div className="p-5 space-y-3">
            <div>
              <span className="text-[10px] font-bold uppercase text-[#087a69] dark:text-emerald-400 tracking-wider">Action Taken</span>
              <p className="text-base font-bold text-[#08215c] dark:text-[#f1f5f9] mt-0.5">
                {caseData.disciplinaryAction.actionTypeName}
              </p>
            </div>
            {caseData.disciplinaryAction.remarks && (
              <div>
                <span className="text-[10px] font-bold uppercase text-[#556987] dark:text-[#94a3b8] tracking-wider">Reason & Notes</span>
                <p className="text-xs text-[#08215c] dark:text-[#cbd5e1] mt-0.5 leading-relaxed">
                  {caseData.disciplinaryAction.remarks}
                </p>
              </div>
            )}
            {caseData.disciplinaryAction.deadline && (
              <div>
                <span className="text-[10px] font-bold uppercase text-[#556987] dark:text-[#94a3b8] tracking-wider">Compliance Deadline</span>
                <p className="text-xs font-semibold text-[#08215c] dark:text-[#f1f5f9] mt-0.5">
                  {new Date(caseData.disciplinaryAction.deadline).toLocaleDateString()}
                </p>
              </div>
            )}
            <div className="pt-2 border-t border-[#bbf7d0]/60 dark:border-emerald-800/60 text-[11px] text-[#087a69] dark:text-emerald-400">
              Resolved on {new Date(caseData.disciplinaryAction.createdAt).toLocaleDateString()} by Discipline Committee
            </div>
          </div>
        </SectionCard>
      )}

      {/* 8. PRIMARY ACTION BAR */}
      {submitError && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-[6px] bg-[#fef2f2] dark:bg-red-950/30 border border-[#fecaca] dark:border-red-900/60 text-xs text-[#b91c1c] dark:text-red-300 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}
      {!isResolved && (
        <PrimaryActionBar
          primaryLabel="Save Decision & Close Case"
          onPrimaryClick={handleExecuteResolution}
          primaryLoading={isSubmitting}
          primaryDisabled={Boolean(actionTypesError) || actionTypes.length === 0 || !selectedActionId}
          secondaryLabel="Keep Open"
          onSecondaryClick={() => navigate(backPath)}
          statusText="COMMITTEE REVIEW"
        />
      )}

      {/* Lightbox / Modal for Evidence inspection if clicked */}
      {selectedEvidenceUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#072159]/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedEvidenceUrl(null)}
        >
          <div
            className="bg-white dark:bg-[#282828] rounded-[12px] overflow-hidden max-w-2xl w-full border border-[#dbe3ef] dark:border-[#333333] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[#e2e8f0] dark:border-[#333333] flex items-center justify-between">
              <span className="text-xs font-bold text-[#08215c] dark:text-[#f1f5f9]">SEALED EVIDENCE INSPECTION</span>
              <button
                type="button"
                onClick={() => setSelectedEvidenceUrl(null)}
                className="text-xs font-bold text-[#64748b] dark:text-[#94a3b8] hover:text-[#08215c] dark:hover:text-[#f1f5f9]"
              >
                Close (ESC)
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-[#f8fafc] dark:bg-[#282828]">
              <img
                src={selectedEvidenceUrl}
                alt="Sealed Artifact"
                className="max-h-[70vh] object-contain rounded-[6px]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
