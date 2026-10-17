import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCases } from '../../hooks/useData';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import { CaseDetailsModal } from '../../components/institutional/CaseDetailsModal';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  ViolationBadge,
  StatMetricCard,
} from '../../components/institutional/DesignSystem';
import {
  AlertTriangle,
  Scale,
  ShieldCheck,
  Calendar,
  UserCheck,
  ArrowRight
} from 'lucide-react';
import { Case } from '../../types';

export default function PrincipalDashboard() {
  const { user } = useAuth();
  const { cases, loading } = useCases();
  const [selectedCase, setSelectedCase] = useState<Case | null>(null);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const isSerious = (c: Case) => c.severity === 'MAJOR' || c.severity === 'CRITICAL';
  const activeCases = cases.filter(c => c.status !== 'RESOLVED' && c.status !== 'REJECTED' && c.status !== 'WITHDRAWN');
  const seriousActive = activeCases.filter(isSerious)
    .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
  const underReview = activeCases.filter(
    c => c.status === 'COMMITTEE_REVIEW' || c.status === 'STUDENT_RESPONSE_SUBMITTED' || c.status === 'HOD_REVIEW'
  ).length;
  const resolvedCases = cases.filter(c => c.status === 'RESOLVED').length;

  return (
    <div className="space-y-5 max-w-6xl pb-12 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">
            Principal's Monitoring Desk
          </h1>
          <p className="text-xs text-[#556987] dark:text-[#a1a1aa] mt-1 font-medium">
            Oversight of serious disciplinary cases across the institution.
            Signed in as <span className="font-bold text-[#08215c] dark:text-[#f5f5f5]">{user?.fullName}</span>
          </p>
        </div>
        <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2.5 py-1 rounded-[6px] border border-[#d6e3f8] dark:border-[#383838] shrink-0 self-start sm:self-auto">
          MONITORING ONLY
        </span>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatMetricCard
          label="SERIOUS ACTIVE CASES"
          value={seriousActive.length}
          subtitle="Major or critical severity, still open"
          subBadge={seriousActive.length > 0 ? 'ATTENTION' : 'NONE'}
          icon={AlertTriangle}
          iconBg="bg-[#feeef0] dark:bg-[#381219]"
          iconColor="text-[#dc2626] dark:text-[#f87171]"
        />
        <StatMetricCard
          label="UNDER REVIEW"
          value={underReview}
          subtitle="HOD, student response or committee stage"
          subBadge="IN PROGRESS"
          icon={Scale}
          iconBg="bg-[#fff1e7] dark:bg-[#381c0d]"
          iconColor="text-[#f47b32]"
        />
        <StatMetricCard
          label="RESOLVED"
          value={resolvedCases}
          subtitle="Cases closed on the registry"
          subBadge="COMPLIANT"
          icon={ShieldCheck}
          iconBg="bg-[#edfdf7] dark:bg-[#06281e]"
          iconColor="text-[#087a69] dark:text-[#34d399]"
        />
      </div>

      {/* Serious Cases Monitor */}
      <SectionCard>
        <SectionHeader
          icon={AlertTriangle}
          title="Serious Cases"
          subtitle="Major and critical incidents requiring institutional attention"
          badge={<StatusBadge variant={seriousActive.length > 0 ? 'urgent' : 'neutral'}>{seriousActive.length} OPEN</StatusBadge>}
        />

        <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
          {seriousActive.map((c) => (
            <div
              key={c.id}
              onClick={() => setSelectedCase(c)}
              className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors cursor-pointer group"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
                    #{c.id}
                  </span>
                  <ViolationBadge
                    label={c.violationClass || c.categoryName}
                    tone={c.violationTone || (c.severity === 'CRITICAL' ? 'red' : 'orange')}
                  />
                  <StatusBadge variant={c.severity === 'CRITICAL' ? 'urgent' : 'watchlist'}>{c.severity}</StatusBadge>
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
                    {c.reporterName || 'Faculty'} • {c.department || 'General'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                <StatusBadge variant="neutral">{c.status.replace(/_/g, ' ')}</StatusBadge>
                <ArrowRight className="w-3.5 h-3.5 text-[#0b2568] dark:text-[#93c5fd] group-hover:translate-x-0.5 transition-transform" />
              </div>
            </div>
          ))}

          {seriousActive.length === 0 && (
            <div className="p-10 text-center">
              <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">No serious active cases</p>
              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto mt-1">
                There are currently no open cases of major or critical severity. All reported incidents are being handled at the appropriate stage.
              </p>
            </div>
          )}
        </div>
      </SectionCard>

      {/* Case Details */}
      {selectedCase && (
        <CaseDetailsModal caseData={selectedCase} onClose={() => setSelectedCase(null)} />
      )}
    </div>
  );
}
