import React, { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useCases } from '../../hooks/useData';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { isOwnCase } from '../../lib/utils';
import {
  caseEvents,
  caseStatusLabel,
  caseStatusShortLabel,
  formatDate,
  hearingOf,
  nextStepText,
} from '../../lib/studentCases';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  ViolationBadge,
  MetadataItem,
  EvidenceCard,
} from '../../components/institutional/DesignSystem';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  User,
  FileText,
  Scale,
  Send,
  Building,
  CheckCircle2,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';

export default function StudentCaseDetails() {
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cases, loading, error, refresh } = useCases();
  const [explanation, setExplanation] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (loading) {
    return <DashboardSkeleton />;
  }

  // A load failure is never presented as "case not found"
  if (error) {
    return (
      <div className="max-w-4xl pb-12">
        <div
          role="alert"
          className="p-4 bg-[#feeef0] dark:bg-[#3b1219]/60 border border-[#fecdd3] dark:border-[#7f1d1d] rounded-[6px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#b91c1c] dark:text-[#f87171] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-[#b91c1c] dark:text-[#fca5a5]">
                We couldn't load your case. Please try again.
              </p>
              <p className="text-[11px] text-[#7f1d1d] dark:text-[#fecaca] mt-0.5">
                Your case details are unavailable until the record service responds.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => refresh?.()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-[6px] border border-[#fecdd3] dark:border-[#7f1d1d] text-[#b91c1c] dark:text-[#fca5a5] hover:bg-[#fee2e2] dark:hover:bg-[#7f1d1d]/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#b91c1c]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
            <button
              type="button"
              onClick={() => navigate('/student/cases')}
              className="px-3 py-1.5 text-[11px] font-bold rounded-[6px] text-[#64748b] dark:text-[#a1a1aa] hover:text-[#08215c] dark:hover:text-white transition-colors cursor-pointer"
            >
              My Cases
            </button>
          </div>
        </div>
      </div>
    );
  }

  const rawId = params['*'] || params.id || location.pathname.split('/student/cases/')[1] || '';
  const decodedId = decodeURIComponent(rawId);
  // Ownership is enforced by Firestore rules; this filter is defence in depth
  // so a student can never render a case that is not theirs.
  const caseData = cases
    .filter((c) => isOwnCase(c, user))
    .find((c) => c.id === decodedId || c.id === rawId || c.id.toLowerCase() === decodedId.toLowerCase());

  if (!caseData) {
    return (
      <div className="p-12 text-center space-y-4">
        <p className="text-sm font-bold text-[#08215c] dark:text-[#f1f5f9]">Case not found.</p>
        <button
          type="button"
          onClick={() => navigate('/student/cases')}
          className="text-xs font-bold text-[#2563eb] dark:text-[#93c5fd] hover:underline"
        >
          Return to My Cases
        </button>
      </div>
    );
  }

  const handleSubmitResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!explanation.trim()) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await api.updateCase(caseData.id, {
        status: 'STUDENT_RESPONSE_SUBMITTED',
        studentResponse: {
          id: `resp-${Date.now()}`,
          caseId: caseData.id,
          explanation: explanation.trim(),
          submittedAt: new Date().toISOString()
        }
      });
      if (refresh) {
        await refresh();
      }
      setSubmittedSuccess(true);
    } catch (err) {
      console.error('Error submitting response:', err);
      // Your written explanation stays on screen so nothing has to be retyped.
      setSubmitError(
        "We couldn't submit your response. Your explanation is still here — please try again, or contact the college office if this keeps happening."
      );
    }

    setIsSubmitting(false);
  };

  const needsResponse =
    !caseData.studentResponse &&
    caseData.status === 'AWAITING_STUDENT_RESPONSE';

  // Progress is built only from timestamps the record actually stores
  const events = caseEvents(caseData);
  const hearing = hearingOf(caseData);

  return (
    <div className="max-w-4xl space-y-5 pb-12 animate-slide-up">
      {/* Back button */}
      <div>
        <button
          type="button"
          onClick={() => navigate('/student/cases')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to My Cases</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#282828] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
                CASE #{caseData.id}
              </span>
              <StatusBadge
                variant={caseData.status === 'RESOLVED' ? 'verified' : needsResponse ? 'urgent' : 'neutral'}
              >
                {caseStatusShortLabel(caseData.status)}
              </StatusBadge>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#08215c] dark:text-[#f1f5f9] tracking-tight">
              {caseData.violationClass || caseData.categoryName}
            </h1>
          </div>

          <div className="text-[11px] text-[#556987] dark:text-[#94a3b8]">
            Date: {new Date(caseData.incidentDate).toLocaleDateString()}
          </div>
        </div>
      </div>

      {/* Current status & progress — from real records only */}
      <SectionCard>
        <SectionHeader
          icon={Scale}
          title="Current Status"
          subtitle={caseStatusLabel(caseData.status)}
          badge={needsResponse ? <StatusBadge variant="urgent">RESPONSE NEEDED</StatusBadge> : undefined}
        />

        <div className="p-5 space-y-4">
          <p className="text-xs text-[#08215c] dark:text-[#f5f5f5] leading-relaxed">{nextStepText(caseData)}</p>

          {hearing && (
            <div className="p-3.5 rounded-[8px] bg-[#fff1e7] dark:bg-[#381c0d]/40 border border-[#fed7aa] dark:border-[#7c2d12] flex items-start gap-2.5 text-xs">
              <Calendar className="w-4 h-4 text-[#f47b32] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-bold text-[#08215c] dark:text-[#fed7aa]">Hearing scheduled</p>
                <p className="text-[11px] text-[#7c2d12] dark:text-[#fed7aa] mt-0.5">
                  {hearing.when}
                  {hearing.room ? ` • ${hearing.room}` : ''}
                  {hearing.officer ? ` • ${hearing.officer}` : ''}
                </p>
              </div>
            </div>
          )}

          <div>
            <span className="text-[10px] font-bold text-[#64748b] dark:text-[#a1a1aa] tracking-wider uppercase">
              Case Progress
            </span>
            <div className="mt-2 space-y-2.5">
              {events.map((ev, idx) => (
                <div key={ev.key} className="flex items-start gap-2.5">
                  <div className="flex flex-col items-center shrink-0">
                    <div className="w-2 h-2 rounded-full bg-[#087a69] dark:bg-[#34d399] mt-1" />
                    {idx < events.length - 1 && (
                      <div className="w-0.5 h-7 bg-[#e2e8f0] dark:bg-[#333333]" />
                    )}
                  </div>
                  <div className="flex items-baseline justify-between gap-3 flex-1 min-w-0 pb-0.5">
                    <span className="text-[11px] font-semibold text-[#08215c] dark:text-[#f5f5f5]">{ev.label}</span>
                    <span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] shrink-0">{formatDate(ev.at)}</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#94a3b8] dark:text-[#71717a] mt-2">
              Entries appear as they are recorded. Stages the college does not timestamp yet are not shown as complete.
            </p>
          </div>
        </div>
      </SectionCard>

      {/* Incident Details Card */}
      <SectionCard>
        <SectionHeader
          icon={FileText}
          title="Incident Report"
          badge={
            <ViolationBadge
              label={caseData.severity + ' SEVERITY'}
              tone={caseData.severity === 'CRITICAL' ? 'red' : 'blue'}
            />
          }
        />

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-[8px] bg-[#f8fafc] dark:bg-[#282828] border border-[#edf2f9] dark:border-[#333333]">
            <MetadataItem
              label="INCIDENT DATE"
              value={new Date(caseData.incidentDate).toLocaleDateString()}
              icon={Calendar}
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
            <MetadataItem
              label="CATEGORY"
              value={caseData.categoryName}
              icon={Building}
            />
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-[#64748b] dark:text-[#a1a1aa] tracking-wider uppercase">
              Incident Description
            </span>
            <div className="p-4 rounded-[8px] bg-white dark:bg-[#181818] border border-[#dbe3ef] dark:border-[#333333] text-xs text-[#08215c] dark:text-[#f5f5f5] leading-relaxed">
              {caseData.description}
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Attached Evidence */}
      {caseData.evidence && caseData.evidence.length > 0 && (
        <SectionCard>
          <SectionHeader
            icon={FileText}
            title="Attached Evidence & Files"
          />
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {caseData.evidence.map((ev) => (
              <EvidenceCard
                key={ev.id}
                fileName={ev.fileName}
                thumbnailUrl={ev.fileUrl.startsWith('http') ? ev.fileUrl : undefined}
                verified={Boolean(ev.fileUrl)}
              />
            ))}
          </div>
        </SectionCard>
      )}

      {/* Student Statement Section */}
      <SectionCard>
        <SectionHeader
          icon={Scale}
          title="Your Explanation / Response"
        />

        <div className="p-5 space-y-4">
          {submittedSuccess && (
            <div
              role="status"
              className="p-3.5 rounded-[8px] bg-[#edfdf7] dark:bg-[#06281e]/50 border border-[#bbf7d0] dark:border-[#065f46] flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-[#087a69] dark:text-[#34d399] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-bold text-[#065f46] dark:text-[#34d399]">Response submitted</p>
                <p className="text-[11px] text-[#047857] dark:text-[#6ee7b7] mt-0.5">
                  Your explanation has been added to case #{caseData.id} and is now with the Discipline Committee.
                </p>
              </div>
            </div>
          )}

          {caseData.studentResponse ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#556987] dark:text-[#a1a1aa]">
                <span className="font-semibold text-[#087a69] dark:text-[#34d399] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#087a69] dark:text-[#34d399]" /> Explanation Submitted
                </span>
                <span>
                  {new Date(caseData.studentResponse.submittedAt).toLocaleDateString()}
                </span>
              </div>
              <div className="p-4 rounded-[8px] bg-[#eef4ff] dark:bg-[#202020] border border-[#cdddf8] dark:border-[#383838] text-xs text-[#08215c] dark:text-[#f5f5f5] leading-relaxed italic">
                "{caseData.studentResponse.explanation}"
              </div>
            </div>
          ) : needsResponse ? (
            <form onSubmit={handleSubmitResponse} className="space-y-4">
              <div className="p-3.5 rounded-[8px] bg-[#fff7ed] dark:bg-[#2a1a0e]/50 border border-[#fed7aa] dark:border-[#7c2d12] text-xs text-[#9a3412] dark:text-amber-300">
                <p className="font-bold">A written explanation has been requested from you on this case.</p>
                <p className="mt-1 leading-relaxed text-[#7c2d12] dark:text-amber-200">
                  Explain what happened in your own words. Your response is added to the case record and is read by the
                  Discipline Committee. It does not change the reported incident, and no deadline is recorded on this
                  case.
                </p>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="p-3 rounded-[6px] bg-[#feeef0] dark:bg-[#3b1219]/60 border border-[#fecdd3] dark:border-[#7f1d1d] flex items-start gap-2.5"
                >
                  <AlertTriangle className="w-4 h-4 text-[#b91c1c] dark:text-[#f87171] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-xs text-[#7f1d1d] dark:text-[#fecaca]">{submitError}</p>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="student-explanation"
                  className="block text-[11px] font-bold text-[#08215c] dark:text-[#f5f5f5] uppercase tracking-wider"
                >
                  Your Explanation <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="student-explanation"
                  rows={4}
                  required
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Explain what happened clearly and honestly..."
                  className="w-full text-xs p-3 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f5f5f5] leading-relaxed"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting || !explanation.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] bg-[#0b2568] dark:bg-[#333333] hover:bg-[#071947] dark:hover:bg-[#444444] text-white text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Sending...' : 'Submit Response'}</span>
                </button>
              </div>
            </form>
          ) : (
            <p className="text-xs text-[#64748b] dark:text-[#a1a1aa]">No response is required at this time.</p>
          )}
        </div>
      </SectionCard>

      {/* Disciplinary Resolution if case resolved */}
      {caseData.disciplinaryAction && (
        <SectionCard className="border-[#bbf7d0] dark:border-emerald-800/60 bg-[#edfdf7]/30 dark:bg-emerald-950/20">
          <SectionHeader
            icon={CheckCircle2}
            title="Disciplinary Decision"
            badge={<StatusBadge variant="verified">RESOLVED</StatusBadge>}
          />
          <div className="p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#08215c] dark:text-[#f1f5f9]">
              {caseData.disciplinaryAction.actionTypeName}
            </h3>
            {caseData.disciplinaryAction.remarks && (
              <p className="text-xs text-[#08215c] dark:text-[#cbd5e1] leading-relaxed">
                {caseData.disciplinaryAction.remarks}
              </p>
            )}
            <p className="text-[11px] text-[#087a69] dark:text-[#34d399] pt-2 border-t border-[#bbf7d0]/60 dark:border-emerald-800/40">
              Decided on: {new Date(caseData.disciplinaryAction.createdAt).toLocaleDateString()}
            </p>
          </div>
        </SectionCard>
      )}
    </div>
  );
}
