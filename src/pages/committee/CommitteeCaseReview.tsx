import React, { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useCases } from '../../hooks/useData';
import { mockActionTypes } from '../../lib/mockData';
import { api } from '../../lib/api';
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
  Radio,
  FileCheck
} from 'lucide-react';
import { CaseStatus } from '../../types';

export default function CommitteeCaseReview() {
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { cases, loading, refresh } = useCases();

  const [selectedActionId, setSelectedActionId] = useState<string>('act-type-1');
  const [committeeRemarks, setCommitteeRemarks] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [selectedEvidenceUrl, setSelectedEvidenceUrl] = useState<string | null>(null);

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
          onClick={() => navigate('/committee/dashboard')}
          className="text-xs font-bold text-[#2563eb] dark:text-[#93c5fd] hover:underline"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const isResolved = caseData.status === 'RESOLVED';

  const handleExecuteResolution = async () => {
    setIsSubmitting(true);
    const selectedAction = mockActionTypes.find((a) => a.id === selectedActionId);

    try {
      await api.updateCase(caseData.id, {
        status: 'RESOLVED',
        resolvedAt: new Date().toISOString(),
        disciplinaryAction: {
          id: `act-${Date.now()}`,
          caseId: caseData.id,
          actionTypeId: selectedActionId,
          actionTypeName: selectedAction?.name || 'Action Taken',
          remarks: committeeRemarks.trim() || 'Discipline committee finalized the decision.',
          assignedBy: 'Discipline Committee',
          createdAt: new Date().toISOString(),
        }
      });
      if (refresh) {
        await refresh();
      }
    } catch (err) {
      console.error('Error executing disciplinary resolution:', err);
    }

    setIsSubmitting(false);
    navigate('/committee/queue');
  };

  const getStatusBadge = (status: CaseStatus) => {
    switch (status) {
      case 'REPORTED':
      case 'AWAITING_STUDENT_RESPONSE':
        return <StatusBadge variant="watchlist">AWAITING STUDENT</StatusBadge>;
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
          onClick={() => navigate('/committee/dashboard')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Cases</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#1e2c4a] pb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#162648] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#1e3a8a]">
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
            <span className="text-[10px] font-semibold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#162648] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#1e3a8a]">
              DETAILS
            </span>
          }
        />

        <div className="p-5 space-y-5">
          {/* Metadata 2-Column Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-[8px] bg-[#f8fafc] dark:bg-[#0c1424] border border-[#edf2f9] dark:border-[#1e2c4a]">
            <MetadataItem
              label="STUDENT USN"
              value={caseData.usn || caseData.studentId}
              icon={GraduationCap}
            />
            <MetadataItem
              label="DEPARTMENT & SEMESTER"
              value={`${caseData.department || 'General'} (${caseData.semester || 'Term 2'})`}
              icon={Building}
            />
            <MetadataItem
              label="LOCATION"
              value={caseData.locationDetail || caseData.location || 'Campus Quad'}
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
            <div className="p-4 rounded-[8px] bg-white dark:bg-[#0c1424] border border-[#dbe3ef] dark:border-[#1e2c4a] text-xs text-[#08215c] dark:text-[#cbd5e1] leading-relaxed">
              {caseData.description}
            </div>
          </div>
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
                fileSize="1.4 MB"
                thumbnailUrl={ev.fileUrl.startsWith('http') ? ev.fileUrl : undefined}
                verified={true}
                onView={() => setSelectedEvidenceUrl(ev.fileUrl)}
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
            <StatusBadge variant="room">
              {caseData.hearingRoom || 'ROOM C-2'}
            </StatusBadge>
          }
        />

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-[8px] bg-[#f0f4fd] dark:bg-[#162648] border border-[#d6e3f8] dark:border-[#1e3a8a] text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase text-[#556987] dark:text-[#94a3b8] block">Hearing Time</span>
              <span className="font-bold text-[#08215c] dark:text-[#f1f5f9] mt-0.5 block">
                {caseData.hearingScheduled || '3:30 PM - 4:15 PM'}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-[#556987] dark:text-[#94a3b8] block">Committee Reviewer</span>
              <span className="font-semibold text-[#08215c] dark:text-[#cbd5e1] mt-0.5 block truncate">
                {caseData.hearingOfficer || 'Discipline Committee Panel'}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-[#556987] dark:text-[#94a3b8] block">Session Status</span>
              <span className="font-bold text-[#087a69] dark:text-emerald-400 mt-0.5 block">
                HEARING SCHEDULED
              </span>
            </div>
          </div>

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
              <div className="p-4 rounded-[8px] bg-[#eef4ff] dark:bg-[#142343] border border-[#cdddf8] dark:border-[#1e3a8a] text-xs text-[#08215c] dark:text-[#cbd5e1] leading-relaxed italic">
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

      {/* 6. GUARDIAN COMMUNICATION LOG */}
      <SectionCard>
        <SectionHeader
          icon={Send}
          title="Parent Communication"
          badge={
            <span className="text-[10px] font-semibold uppercase text-[#087a69] dark:text-emerald-300 bg-[#edfdf7] dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-[#bbf7d0] dark:border-emerald-800">
              PARENTS NOTIFIED
            </span>
          }
        />

        <div className="p-5 space-y-3">
          {/* Item 1 */}
          <div className="flex items-center justify-between p-3 rounded-[6px] bg-[#f8fafc] dark:bg-[#0c1424] border border-[#e2e8f0] dark:border-[#1e2c4a] text-xs">
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 rounded-full bg-[#edfdf7] dark:bg-emerald-950/60 border border-[#bbf7d0] dark:border-emerald-800 flex items-center justify-center text-[#087a69] dark:text-emerald-400 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#087a69] dark:text-emerald-400" />
              </div>
              <div>
                <p className="font-bold text-[#08215c] dark:text-[#f1f5f9]">Notice Sent to Parent / Guardian</p>
                <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Sent via SMS and email</p>
              </div>
            </div>
            <span className="text-[11px] text-[#556987] dark:text-[#94a3b8]">Delivered</span>
          </div>

          {/* Item 2 */}
          <div className="flex items-center justify-between p-3 rounded-[6px] bg-[#f8fafc] dark:bg-[#0c1424] border border-[#e2e8f0] dark:border-[#1e2c4a] text-xs">
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 rounded-full bg-[#eef4ff] dark:bg-[#162648] border border-[#cdddf8] dark:border-[#1e3a8a] flex items-center justify-center text-[#2563eb] dark:text-[#60a5fa] shrink-0">
                <Radio className="w-3.5 h-3.5 text-[#2563eb] dark:text-[#60a5fa]" />
              </div>
              <div>
                <p className="font-bold text-[#08215c] dark:text-[#f1f5f9]">Parent Hearing Confirmation</p>
                <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Parent confirmed they will attend the hearing session</p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-[#087a69] dark:text-emerald-300 bg-[#edfdf7] dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-[#bbf7d0] dark:border-emerald-800">
              CONFIRMED
            </span>
          </div>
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ResolutionOption
                title="Official Written Warning"
                description="A formal written warning is given to the student and recorded in their file."
                badge="WARNING"
                selected={selectedActionId === 'act-type-1'}
                onSelect={() => setSelectedActionId('act-type-1')}
              />
              <ResolutionOption
                title="Campus Community Service"
                description="Student must complete community or campus assistance hours under supervision."
                badge="SERVICE"
                selected={selectedActionId === 'act-type-2'}
                onSelect={() => setSelectedActionId('act-type-2')}
              />
              <ResolutionOption
                title="Disciplinary Probation"
                description="Student is placed on probation and loses extracurricular privileges."
                badge="PROBATION"
                selected={selectedActionId === 'act-type-3'}
                onSelect={() => setSelectedActionId('act-type-3')}
              />
              <ResolutionOption
                title="Exam Cancellation / Course Retake"
                description="Exam scores for this subject are cancelled and must be retaken."
                badge="SUSPENSION / RETAKE"
                selected={selectedActionId === 'act-type-4'}
                onSelect={() => setSelectedActionId('act-type-4')}
              />
            </div>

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
                className="w-full text-xs p-3 rounded-[6px] border border-[#dbe3ef] dark:border-[#1e2c4a] focus:border-[#2563eb] bg-white dark:bg-[#0c1424] outline-none text-[#08215c] dark:text-[#f1f5f9] leading-relaxed"
              />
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
            <div className="pt-2 border-t border-[#bbf7d0]/60 dark:border-emerald-800/60 text-[11px] text-[#087a69] dark:text-emerald-400">
              Resolved on {new Date(caseData.disciplinaryAction.createdAt).toLocaleDateString()} by Discipline Committee
            </div>
          </div>
        </SectionCard>
      )}

      {/* 8. PRIMARY ACTION BAR */}
      {!isResolved && (
        <PrimaryActionBar
          primaryLabel="Save Decision & Close Case"
          onPrimaryClick={handleExecuteResolution}
          primaryLoading={isSubmitting}
          secondaryLabel="Keep Open"
          onSecondaryClick={() => navigate('/committee/queue')}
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
            className="bg-white dark:bg-[#111a2e] rounded-[12px] overflow-hidden max-w-2xl w-full border border-[#dbe3ef] dark:border-[#1e2c4a] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[#e2e8f0] dark:border-[#1e2c4a] flex items-center justify-between">
              <span className="text-xs font-bold text-[#08215c] dark:text-[#f1f5f9]">SEALED EVIDENCE INSPECTION</span>
              <button
                type="button"
                onClick={() => setSelectedEvidenceUrl(null)}
                className="text-xs font-bold text-[#64748b] dark:text-[#94a3b8] hover:text-[#08215c] dark:hover:text-[#f1f5f9]"
              >
                Close (ESC)
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-[#f8fafc] dark:bg-[#0c1424]">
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
