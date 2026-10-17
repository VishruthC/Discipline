import React, { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useCases } from '../../hooks/useData';
import { api } from '../../lib/api';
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
  GraduationCap,
  FileText,
  Scale,
  Send,
  Building,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Upload
} from 'lucide-react';
import { CaseStatus } from '../../types';

export default function StudentCaseDetails() {
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { cases, loading, refresh } = useCases();
  const [explanation, setExplanation] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const rawId = params['*'] || params.id || location.pathname.split('/student/cases/')[1] || '';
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
    }

    setIsSubmitting(false);
  };

  const needsResponse =
    !caseData.studentResponse &&
    caseData.status === 'AWAITING_STUDENT_RESPONSE';

  const getStatusBadge = (status: CaseStatus) => {
    switch (status) {
      case 'REPORTED':
      case 'HOD_REVIEW':
        return <StatusBadge variant="neutral">UNDER HOD REVIEW</StatusBadge>;
      case 'AWAITING_STUDENT_RESPONSE':
        return <StatusBadge variant="watchlist">RESPONSE REQUIRED</StatusBadge>;
      case 'STUDENT_RESPONSE_SUBMITTED':
      case 'COMMITTEE_REVIEW':
        return <StatusBadge variant="urgent">UNDER REVIEW</StatusBadge>;
      case 'RESOLVED':
        return <StatusBadge variant="verified">RESOLVED</StatusBadge>;
      default:
        return <StatusBadge variant="neutral">{status.replace(/_/g, ' ')}</StatusBadge>;
    }
  };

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
              {getStatusBadge(caseData.status)}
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

        <div className="p-5">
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
              <p className="text-xs text-[#556987] dark:text-[#a1a1aa] leading-relaxed">
                You can write your side of the story or explanation below for the Discipline Committee to review.
              </p>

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
