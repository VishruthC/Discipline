import React, { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useCases } from '../../hooks/useData';
import { api } from '../../lib/api';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import { CaseDetailsModal } from '../../components/institutional/CaseDetailsModal';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  MetadataItem,
  EvidenceCard,
} from '../../components/institutional/DesignSystem';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  User,
  GraduationCap,
  Building,
  UserCheck,
  Calendar,
  Building as BuildingIcon
} from 'lucide-react';

export default function HODReview() {
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { cases, loading, refresh } = useCases();

  const [isProcessing, setIsProcessing] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [rejectRemarks, setRejectRemarks] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const rawId = params['*'] || params.id || location.pathname.split('/hod/review/')[1] || '';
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
          onClick={() => navigate('/hod/dashboard')}
          className="text-xs font-bold text-[#2563eb] dark:text-[#93c5fd] hover:underline"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const isPending = caseData.status === 'REPORTED' || caseData.status === 'HOD_REVIEW';

  const setStatus = async (updates: Parameters<typeof api.updateCase>[1]) => {
    setIsProcessing(true);
    try {
      await api.updateCase(caseData.id, updates);
      if (refresh) await refresh();
      setIsProcessing(false);
      navigate('/hod/dashboard');
      return true;
    } catch (err) {
      console.error('Error updating case:', err);
      setIsProcessing(false);
      return false;
    }
  };

  const handleBeginReview = () => setStatus({ status: 'HOD_REVIEW' });

  const handleApprove = () =>
    setStatus({
      status: 'AWAITING_STUDENT_RESPONSE',
      guardianNotified: caseData.severity === 'MAJOR' || caseData.severity === 'CRITICAL' ? true : caseData.guardianNotified
    });

  const handleRejectConfirm = async () => {
    if (!rejectRemarks.trim()) {
      setRejectError('A reason is required to reject a case.');
      return;
    }
    const ok = await setStatus({
      status: 'REJECTED',
      remarks: rejectRemarks.trim(),
      resolvedAt: new Date().toISOString()
    });
    if (ok) {
      setShowReject(false);
      setRejectRemarks('');
      setRejectError(null);
    } else {
      setRejectError('Failed to reject the case. Please try again.');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'REPORTED':
        return <StatusBadge variant="watchlist">NEW REPORT</StatusBadge>;
      case 'HOD_REVIEW':
        return <StatusBadge variant="urgent">HOD REVIEW IN PROGRESS</StatusBadge>;
      case 'AWAITING_STUDENT_RESPONSE':
        return <StatusBadge variant="room">FORWARDED TO STUDENT</StatusBadge>;
      case 'REJECTED':
        return <StatusBadge variant="neutral">REJECTED</StatusBadge>;
      default:
        return <StatusBadge variant="neutral">{status.replace(/_/g, ' ')}</StatusBadge>;
    }
  };

  return (
    <div className="max-w-5xl space-y-5 pb-12 animate-slide-up">
      {/* Header */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => navigate('/hod/dashboard')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Review Desk</span>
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
              {caseData.studentName} — {caseData.violationClass || caseData.categoryName}
            </h1>
          </div>

          <span className="text-[11px] text-[#556987] dark:text-[#94a3b8] shrink-0">
            Reported on {new Date(caseData.createdAt).toLocaleDateString()}
          </span>
        </div>
      </div>

      {/* Violation Banner */}
      <div className="p-3.5 rounded-[8px] bg-[#feeef0] dark:bg-red-950/30 border border-[#fecdd3] dark:border-red-900/50 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#991b1b] dark:text-red-400 shrink-0" />
          <div className="text-xs">
            <span className="font-bold text-[#991b1b] dark:text-red-300 uppercase tracking-wider mr-2">
              Violation:
            </span>
            <span className="text-[#881337] dark:text-red-200 font-semibold">
              {caseData.violationClass || caseData.categoryName} ({caseData.severity} Severity)
            </span>
          </div>
        </div>
        <span className="text-[10px] font-bold uppercase text-[#991b1b] dark:text-red-300 bg-white/70 dark:bg-red-900/40 px-2 py-0.5 rounded border border-[#fecdd3] dark:border-red-800 shrink-0">
          HOD ASSESSMENT
        </span>
      </div>

      {/* Incident Details */}
      <SectionCard>
        <SectionHeader
          icon={UserCheck}
          title="Incident Details"
          badge={<StatusBadge variant="default">FACULTY REPORT</StatusBadge>}
        />
        <div className="p-5 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-[8px] bg-[#f8fafc] dark:bg-[#282828] border border-[#edf2f9] dark:border-[#333333]">
            <MetadataItem
              label="STUDENT USN"
              value={caseData.usn || caseData.studentId}
              icon={GraduationCap}
            />
            <MetadataItem
              label="DEPARTMENT & SEMESTER"
              value={`${caseData.department || 'General'} (${caseData.semester || '—'})`}
              icon={BuildingIcon}
            />
            <MetadataItem
              label="DATE & TIME"
              value={`${new Date(caseData.incidentDate).toLocaleDateString()}${caseData.incidentTime ? ` • ${caseData.incidentTime}` : ''}`}
              icon={Calendar}
            />
            <MetadataItem
              label="REPORTED BY"
              value={caseData.reporterName || 'Faculty Member'}
              icon={User}
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8] tracking-wider uppercase">
              Incident Report
            </span>
            <div className="p-4 rounded-[8px] bg-white dark:bg-[#282828] border border-[#dbe3ef] dark:border-[#333333] text-xs text-[#08215c] dark:text-[#cbd5e1] leading-relaxed">
              {caseData.description}
            </div>
          </div>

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

          {caseData.evidence && caseData.evidence.length > 0 && (
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-[#64748b] dark:text-[#94a3b8] tracking-wider uppercase">
                Attached Evidence ({caseData.evidence.length})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {caseData.evidence.map((ev) => (
                  <EvidenceCard
                    key={ev.id}
                    fileName={ev.fileName}
                    thumbnailUrl={ev.fileUrl || undefined}
                    verified={Boolean(ev.fileUrl)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </SectionCard>

      {/* HOD Decision */}
      {isPending ? (
        <SectionCard>
          <SectionHeader
            icon={CheckCircle2}
            title="HOD Assessment"
            subtitle="Approve to notify the student for their formal response, or reject with a reason"
          />
          <div className="p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            {!showReject && (
              <>
                {caseData.status === 'REPORTED' && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleBeginReview}
                    className="px-4 py-2.5 text-xs font-bold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#d4d4d8] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    Begin Review
                  </button>
                )}
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleApprove}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold rounded-[6px] bg-[#087a69] hover:bg-[#066052] disabled:opacity-50 text-white transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isProcessing ? 'Forwarding...' : 'Approve & Notify Student'}
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setShowReject(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold rounded-[6px] border border-[#fecaca] bg-[#fef2f2] dark:bg-[#ef4444]/10 text-[#b91c1c] dark:text-[#f87171] hover:bg-[#fee2e2] dark:hover:bg-[#ef4444]/20 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject
                </button>
              </>
            )}
          </div>
        </SectionCard>
      ) : (
        <SectionCard className="border-[#bbf7d0] dark:border-emerald-800 bg-[#edfdf7]/30 dark:bg-emerald-950/20">
          <SectionHeader
            icon={CheckCircle2}
            title="HOD Assessment Complete"
            badge={getStatusBadge(caseData.status)}
          />
          <div className="p-5 text-xs text-[#556987] dark:text-[#94a3b8] space-y-1">
            {caseData.status === 'AWAITING_STUDENT_RESPONSE' && (
              <p>The case has been forwarded to the student for their formal written response. It is now visible in the committee workflow.</p>
            )}
            {caseData.status === 'REJECTED' && (
              <div className="space-y-1">
                <p className="font-bold text-[#08215c] dark:text-[#f5f5f5]">Case rejected with reason:</p>
                <p>{caseData.remarks || 'No reason recorded.'}</p>
              </div>
            )}
            {(caseData.status === 'COMMITTEE_REVIEW' || caseData.status === 'STUDENT_RESPONSE_SUBMITTED' || caseData.status === 'ACTION_ASSIGNED' || caseData.status === 'RESOLVED') && (
              <p>This case has progressed past the HOD stage. Open the case details to view its current state.</p>
            )}
          </div>
        </SectionCard>
      )}

      {/* Case Details Dialog */}
      {showDetails && (
        <CaseDetailsModal caseData={caseData} onClose={() => setShowDetails(false)} />
      )}

      {/* Reject Modal */}
      {showReject && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => !isProcessing && setShowReject(false)}
        >
          <div
            className="bg-white dark:bg-[#181818] border border-[#dbe3ef] dark:border-[#383838] rounded-[10px] shadow-2xl w-full max-w-md overflow-hidden text-[#08215c] dark:text-[#f1f5f9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-6 py-4 border-b border-red-100 dark:border-red-950/40 bg-red-50/60 dark:bg-red-950/20">
              <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
              <h2 className="text-base font-bold text-red-900 dark:text-red-200">Reject Case #{caseData.id}</h2>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="hod-reject-reason" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f1f5f9] uppercase tracking-wider">
                  Reason for Rejection <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="hod-reject-reason"
                  rows={3}
                  value={rejectRemarks}
                  onChange={(e) => setRejectRemarks(e.target.value)}
                  placeholder="Recorded permanently on the case ledger..."
                  className="w-full text-xs p-3 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] bg-white dark:bg-[#282828] outline-none text-[#08215c] dark:text-[#f1f5f9] leading-relaxed"
                />
                {rejectError && (
                  <p className="text-[11px] font-medium text-red-600 dark:text-red-400">{rejectError}</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-3.5 border-t border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020]">
              <button
                type="button"
                onClick={() => setShowReject(false)}
                disabled={isProcessing}
                className="px-3.5 py-2 text-xs font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] text-[#475569] dark:text-[#d4d4d8] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRejectConfirm}
                disabled={isProcessing}
                className="px-4 py-2 text-xs font-bold rounded-[6px] bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-50 text-white transition-colors cursor-pointer"
              >
                {isProcessing ? 'Rejecting...' : 'Reject Case'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
