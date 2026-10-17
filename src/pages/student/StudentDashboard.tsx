import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useCases } from '../../hooks/useData';
import { useAuth } from '../../contexts/AuthContext';
import { isOwnCase } from '../../lib/utils';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  ViolationBadge,
  StatMetricCard,
  AlertBanner,
} from '../../components/institutional/DesignSystem';
import {
  FileText,
  AlertTriangle,
  Clock,
  ArrowRight,
  ShieldCheck,
  Building,
  GraduationCap,
  Calendar
} from 'lucide-react';
import { CaseStatus } from '../../types';

export default function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { cases, loading } = useCases();

  if (loading) {
    return <DashboardSkeleton />;
  }

  // RBAC: a student only ever sees cases filed against them
  const myCases = cases.filter(c => isOwnCase(c, user));

  // Find cases for student
  const activeCases = myCases.filter(c => c.status !== 'RESOLVED' && c.status !== 'REJECTED');
  // Students respond only after the HOD forwards the case
  const requiresResponse = activeCases.filter(
    c => c.status === 'AWAITING_STUDENT_RESPONSE'
  );
  const resolvedCases = myCases.filter(c => c.status === 'RESOLVED');

  const getStatusBadge = (status: CaseStatus) => {
    switch (status) {
      case 'REPORTED':
      case 'HOD_REVIEW':
        return <StatusBadge variant="neutral">UNDER HOD REVIEW</StatusBadge>;
      case 'AWAITING_STUDENT_RESPONSE':
        return <StatusBadge variant="watchlist">RESPONSE REQUIRED</StatusBadge>;
      case 'STUDENT_RESPONSE_SUBMITTED':
      case 'COMMITTEE_REVIEW':
        return <StatusBadge variant="urgent">UNDER COMMITTEE INQUIRY</StatusBadge>;
      case 'RESOLVED':
        return <StatusBadge variant="verified">RESOLVED / DISCHARGED</StatusBadge>;
      default:
        return <StatusBadge variant="neutral">{status.replace(/_/g, ' ')}</StatusBadge>;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Student Registry Profile Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4 animate-slide-up">
        <div>
          <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">
            Student Conduct & Academic Integrity Ledger
          </h1>
          <p className="text-xs text-[#556987] dark:text-[#a1a1aa] mt-1 font-medium">
            Record Holder: <span className="font-bold text-[#08215c] dark:text-[#f5f5f5]">{user?.fullName}</span> • USN: <span className="text-[#2563eb] dark:text-[#60a5fa]">{user?.identifier || 'USN not set'}</span>
          </p>
        </div>

        {user?.status && (
          <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2.5 py-1 rounded-[6px] border border-[#d6e3f8] dark:border-[#383838] shrink-0 self-start sm:self-auto">
            ACADEMIC STATUS: {user.status.toUpperCase()}
          </span>
        )}
      </div>

      {/* Summons / Urgent Action Banner if response is required */}
      {requiresResponse.length > 0 && (
        <div className="animate-slide-up-delay-1">
          <AlertBanner
            categoryTag="FORMAL NOTICE"
            refCode={requiresResponse[0].id}
            title="Mandatory Deposition Required: Disciplinary Hearing Pending"
            description={`Case docket #${requiresResponse[0].id} regarding '${requiresResponse[0].violationClass || requiresResponse[0].categoryName}' requires your formal written explanation prior to tribunal convening.`}
            primaryActionLabel="SUBMIT EXPLANATION"
            onPrimaryAction={() => navigate(`/student/cases/${requiresResponse[0].id}`)}
          />
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-slide-up-delay-2">
        <StatMetricCard
          label="ACTIVE CITATIONS"
          value={activeCases.length}
          subtitle="Currently open on ledger"
          subBadge="STATUS"
          icon={AlertTriangle}
          iconBg="bg-[#fff1e7] dark:bg-[#381c0d]"
          iconColor="text-[#f47b32]"
        />
        <StatMetricCard
          label="ACTION REQUIRED"
          value={requiresResponse.length}
          subtitle="Awaiting your response"
          subBadge="URGENT"
          icon={Clock}
          iconBg="bg-[#feeef0] dark:bg-[#381219]"
          iconColor="text-[#dc2626] dark:text-[#f87171]"
        />
        <StatMetricCard
          label="RESOLVED / DISCHARGED"
          value={resolvedCases.length}
          subtitle="Cleared disciplinary records"
          subBadge="COMPLIANT"
          icon={ShieldCheck}
          iconBg="bg-[#edfdf7] dark:bg-[#06281e]"
          iconColor="text-[#087a69] dark:text-[#34d399]"
        />
      </div>

      {/* Active Dockets Card */}
      <div className="animate-slide-up-delay-3">
        <SectionCard>
          <SectionHeader
            icon={FileText}
            title="Personal Conduct Dockets"
            badge={
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#a1a1aa] bg-[#f1f5f9] dark:bg-[#262626] px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838]">
                OFFICIAL STUDENT RECORD
              </span>
            }
          />

          <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
            {myCases.map((c) => (
              <div
                key={c.id}
                onClick={() => navigate(`/student/cases/${c.id}`)}
                className="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors cursor-pointer group"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
                      #{c.id}
                    </span>
                    <ViolationBadge
                      label={c.violationClass || c.categoryName}
                      tone={c.violationTone || 'blue'}
                    />
                    {getStatusBadge(c.status)}
                  </div>

                  <p className="text-xs text-[#08215c] dark:text-[#f5f5f5] font-medium leading-relaxed max-w-2xl line-clamp-2">
                    {c.description}
                  </p>

                  <div className="flex items-center gap-4 text-[11px] text-[#64748b] dark:text-[#a1a1aa] pt-0.5">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd]" />
                      Incident Date: {new Date(c.incidentDate).toLocaleDateString()}
                    </span>
                    {c.hearingScheduled && (
                      <span className="font-semibold text-[#f47b32]">
                        Hearing: {c.hearingScheduled}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors">
                    View Dossier
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#0b2568] dark:text-[#93c5fd] group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            ))}

            {myCases.length === 0 && (
              <div className="p-8 text-center text-xs text-[#64748b] dark:text-[#a1a1aa]">
                No disciplinary citations or conduct matters recorded on your ledger.
              </div>
            )}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
