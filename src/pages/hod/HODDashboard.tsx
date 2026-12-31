import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCases, useParentMeetings } from '../../hooks/useData';
import { summariseParentMeetings } from '../../lib/parentMeetings';
import { isActionOverdue } from '../../lib/disciplineActions';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  ViolationBadge,
  StatMetricCard,
} from '../../components/institutional/DesignSystem';
import {
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeftRight,
  ShieldCheck,
  Inbox,
  Calendar,
  UserCheck
} from 'lucide-react';
import { Case } from '../../types';

export default function HODDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { cases, loading, refresh } = useCases();
  const { meetings, error: meetingsError } = useParentMeetings();

  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Case | null>(null);
  const [rejectRemarks, setRejectRemarks] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  if (loading) {
    return <DashboardSkeleton />;
  }

  // Cases awaiting the HOD gate (spec workflow: HOD Review after report)
  const pendingReview = cases
    .filter(c => c.status === 'REPORTED' || c.status === 'HOD_REVIEW')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const activeCases = cases.filter(c => c.status !== 'RESOLVED' && c.status !== 'REJECTED' && c.status !== 'WITHDRAWN');
  const resolvedCases = cases.filter(c => c.status === 'RESOLVED');

  // Follow-ups due: a recorded compliance deadline has passed and completion
  // has not been recorded. Resolved cases carry most actions, so this is
  // counted across the whole register, not only open cases.
  const followUpsDue = cases.filter((c) => isActionOverdue(c)).length;

  const meetingSummary = summariseParentMeetings(meetings);

  const handleApprove = async (c: Case) => {
    setIsProcessing(c.id);
    try {
      await api.updateCase(c.id, {
        status: 'AWAITING_STUDENT_RESPONSE',
        guardianNotified: c.severity === 'MAJOR' || c.severity === 'CRITICAL' ? true : c.guardianNotified
      });
      if (refresh) await refresh();
    } catch (err) {
      console.error('Error approving case:', err);
    }
    setIsProcessing(null);
  };

  const handleRejectConfirm = async () => {
    if (!rejectTarget) return;
    if (!rejectRemarks.trim()) {
      setRejectError('A reason is required to reject a case.');
      return;
    }
    setIsProcessing(rejectTarget.id);
    try {
      await api.updateCase(rejectTarget.id, {
        status: 'REJECTED',
        remarks: rejectRemarks.trim(),
        resolvedAt: new Date().toISOString()
      });
      if (refresh) await refresh();
      setRejectTarget(null);
      setRejectRemarks('');
      setRejectError(null);
    } catch (err) {
      console.error('Error rejecting case:', err);
      setRejectError('Failed to reject the case. Please try again.');
    }
    setIsProcessing(null);
  };

  return (
    <div className="space-y-5 max-w-6xl pb-12 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">
            HOD Review Desk
          </h1>
          <p className="text-xs text-[#556987] dark:text-[#a1a1aa] mt-1 font-medium">
            Review reported incidents, assess severity, and forward cases for student response.
            Signed in as <span className="font-bold text-[#08215c] dark:text-[#f5f5f5]">{user?.fullName}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/hod/cases')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors shrink-0 self-start sm:self-auto"
        >
          <span>View All Cases</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatMetricCard
          label="PENDING HOD REVIEW"
          value={pendingReview.length}
          subtitle={pendingReview.length > 0 ? 'Reports awaiting your decision' : 'Queue is clear'}
          subBadge={pendingReview.length > 0 ? 'ACTION NEEDED' : 'CLEAR'}
          icon={Inbox}
          iconBg="bg-[#fff1e7] dark:bg-[#381c0d]"
          iconColor="text-[#f47b32]"
        />
        <StatMetricCard
          label="ACTIVE CASES"
          value={activeCases.length}
          subtitle="All open cases in the registry"
          subBadge="IN PROGRESS"
          icon={ArrowLeftRight}
          iconBg="bg-[#eef4ff] dark:bg-[#282828]"
          iconColor="text-[#08215c] dark:text-[#93c5fd]"
        />
        <StatMetricCard
          label="FOLLOW-UPS DUE"
          value={followUpsDue}
          subtitle="Actions past their compliance deadline"
          subBadge={followUpsDue > 0 ? 'OVERDUE' : 'NONE'}
          icon={Calendar}
          iconBg="bg-[#feeef0] dark:bg-[#381219]"
          iconColor="text-[#dc2626] dark:text-[#f87171]"
        />
        <StatMetricCard
          label="PARENT MEETINGS PENDING"
          value={meetingsError ? '—' : meetingSummary.pending}
          subtitle={meetingsError ? 'Meeting records could not be loaded' : 'Recorded meetings with no attendance marked'}
          subBadge={
            meetingsError
              ? 'UNAVAILABLE'
              : meetingSummary.overdue > 0
                ? `${meetingSummary.overdue} OVERDUE`
                : meetingSummary.pending > 0
                  ? 'PENDING'
                  : 'NONE'
          }
          icon={UserCheck}
        />
      </div>

      {/* Pending Review Queue */}
      <SectionCard>
        <SectionHeader
          icon={Inbox}
          title="Pending HOD Review"
          subtitle="Approve to notify the student, or reject with a recorded reason"
          badge={<StatusBadge variant={pendingReview.length > 0 ? 'watchlist' : 'neutral'}>{pendingReview.length} WAITING</StatusBadge>}
        />

        <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
          {pendingReview.map((c) => (
            <div
              key={c.id}
              className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors"
            >
              <div
                className="space-y-1.5 min-w-0 cursor-pointer"
                onClick={() => navigate(`/hod/review/${encodeURIComponent(c.id)}`)}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
                    #{c.id}
                  </span>
                  <ViolationBadge
                    label={c.violationClass || c.categoryName}
                    tone={c.violationTone || (c.severity === 'CRITICAL' ? 'red' : 'blue')}
                  />
                  <StatusBadge variant="neutral">{c.severity}</StatusBadge>
                </div>
                <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] truncate">
                  {c.studentName || 'Unknown Student'}
                  <span className="font-medium text-[#2563eb] dark:text-[#60a5fa]"> • {c.usn || c.studentId}</span>
                </p>
                <div className="flex items-center gap-4 text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd]" />
                    {new Date(c.incidentDate).toLocaleDateString()}
                    {c.incidentTime ? ` • ${c.incidentTime}` : ''}
                  </span>
                  <span className="flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd]" />
                    {c.reporterName || 'Faculty'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end lg:self-auto">
                <button
                  type="button"
                  disabled={isProcessing === c.id}
                  onClick={() => handleApprove(c)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-[6px] bg-[#087a69] hover:bg-[#066052] disabled:opacity-50 text-white transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessing === c.id}
                  onClick={() => {
                    setRejectTarget(c);
                    setRejectRemarks('');
                    setRejectError(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-[6px] border border-[#fecaca] bg-[#fef2f2] dark:bg-[#ef4444]/10 text-[#b91c1c] dark:text-[#f87171] hover:bg-[#fee2e2] dark:hover:bg-[#ef4444]/20 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/hod/review/${encodeURIComponent(c.id)}`)}
                  className="p-2 text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors cursor-pointer"
                  title="Open full review"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          {pendingReview.length === 0 && (
            <div className="p-10 text-center">
              <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">No reports awaiting HOD review</p>
              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto mt-1">
                When faculty report a new incident, it will appear here for your review and severity assessment.
              </p>
            </div>
          )}
        </div>
      </SectionCard>

      {/* Case Snapshot */}
      <SectionCard>
        <SectionHeader
          icon={ShieldCheck}
          title="Registry Snapshot"
          badge={
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#a1a1aa] bg-[#f1f5f9] dark:bg-[#262626] px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838]">
              {cases.length} TOTAL
            </span>
          }
        />
        <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="flex items-center justify-between p-3 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#333333]">
            <span className="text-[#556987] dark:text-[#a1a1aa]">Awaiting student response</span>
            <span className="font-bold text-[#08215c] dark:text-[#f5f5f5]">
              {cases.filter(c => c.status === 'AWAITING_STUDENT_RESPONSE').length}
            </span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#333333]">
            <span className="text-[#556987] dark:text-[#a1a1aa]">Under committee review</span>
            <span className="font-bold text-[#08215c] dark:text-[#f5f5f5]">
              {cases.filter(c => c.status === 'COMMITTEE_REVIEW' || c.status === 'STUDENT_RESPONSE_SUBMITTED').length}
            </span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#333333]">
            <span className="text-[#556987] dark:text-[#a1a1aa]">Resolved</span>
            <span className="font-bold text-[#087a69] dark:text-[#34d399]">{resolvedCases.length}</span>
          </div>
        </div>
      </SectionCard>

      {/* Reject Confirmation Modal */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => !isProcessing && setRejectTarget(null)}
        >
          <div
            className="bg-white dark:bg-[#181818] border border-[#dbe3ef] dark:border-[#383838] rounded-[10px] shadow-2xl w-full max-w-md overflow-hidden text-[#08215c] dark:text-[#f1f5f9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-6 py-4 border-b border-red-100 dark:border-red-950/40 bg-red-50/60 dark:bg-red-950/20">
              <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
              <div>
                <h2 className="text-base font-bold text-red-900 dark:text-red-200">Reject Case #{rejectTarget.id}</h2>
                <p className="text-[11px] text-[#556987] dark:text-[#94a3b8] mt-0.5">
                  The case will be closed and the reason recorded on the ledger.
                </p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3 bg-[#f8fafc] dark:bg-[#202020] rounded-[6px] border border-[#e2e8f0] dark:border-[#333333] text-[11px] text-[#556987] dark:text-[#94a3b8]">
                {rejectTarget.studentName} • {rejectTarget.categoryName}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reject-reason" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f1f5f9] uppercase tracking-wider">
                  Reason for Rejection <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="reject-reason"
                  rows={3}
                  value={rejectRemarks}
                  onChange={(e) => setRejectRemarks(e.target.value)}
                  placeholder="e.g. Insufficient evidence; incident does not breach the code of conduct..."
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
                onClick={() => setRejectTarget(null)}
                disabled={Boolean(isProcessing)}
                className="px-3.5 py-2 text-xs font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] text-[#475569] dark:text-[#d4d4d8] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] transition-colors cursor-pointer"
              >
                Keep Case
              </button>
              <button
                type="button"
                onClick={handleRejectConfirm}
                disabled={Boolean(isProcessing)}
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
