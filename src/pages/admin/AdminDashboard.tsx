import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCases, useUsers, useParentMeetings } from '../../hooks/useData';
import { summariseParentMeetings } from '../../lib/parentMeetings';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import { SectionCard, SectionHeader, StatMetricCard, StatusBadge, ViolationBadge } from '../../components/institutional/DesignSystem';
import { Users, Settings, Activity, ShieldCheck, ArrowRight, UserPlus, Sliders, Database, Scale, Calendar, UserCheck } from 'lucide-react';
import { CaseStatus } from '../../types';

export default function AdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { cases, loading } = useCases();
  const { users, loading: usersLoading } = useUsers();
  const { meetings, loading: meetingsLoading, error: meetingsError } = useParentMeetings();

  if (loading || usersLoading || meetingsLoading) {
    return <DashboardSkeleton />;
  }

  const totalUsers = users.length;
  const activeCasesList = cases
    .filter(c => c.status !== 'RESOLVED' && c.status !== 'REJECTED' && c.status !== 'WITHDRAWN')
    .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
  const resolvedCases = cases.filter(c => c.status === 'RESOLVED').length;
  const meetingSummary = summariseParentMeetings(meetings);

  const getStatusBadge = (status: CaseStatus) => {
    switch (status) {
      case 'REPORTED':
      case 'AWAITING_STUDENT_RESPONSE':
        return <StatusBadge variant="watchlist">AWAITING STUDENT</StatusBadge>;
      case 'STUDENT_RESPONSE_SUBMITTED':
      case 'COMMITTEE_REVIEW':
        return <StatusBadge variant="urgent">UNDER REVIEW</StatusBadge>;
      case 'ACTION_ASSIGNED':
        return <StatusBadge variant="pending">ACTION ASSIGNED</StatusBadge>;
      default:
        return <StatusBadge variant="neutral">{status.replace(/_/g, ' ')}</StatusBadge>;
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#dbe3ef] dark:border-[#333333] pb-4 animate-slide-up">
        <div>
          <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f1f5f9] tracking-tight">
            Central Registry Administration
          </h1>
          <p className="text-xs text-[#556987] dark:text-[#94a3b8] mt-1 font-medium">
            Magistrate Terminal: Authenticated as <span className="font-bold text-[#08215c] dark:text-[#f1f5f9]">{user?.fullName}</span> ({user?.role})
          </p>
        </div>
      </div>

      {/* 3 Stat Metrics with Easy Words */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 animate-slide-up-delay-1">
        <StatMetricCard
          label="TOTAL USERS"
          value={totalUsers}
          subtitle="Students, teachers & staff"
          subBadge="ACTIVE"
          icon={Users}
        />
        <StatMetricCard
          label="ACTIVE CASES"
          value={activeCasesList.length}
          subtitle="Currently open and in progress"
          subBadge="IN PROGRESS"
          icon={Activity}
          iconBg="bg-[#fff1e7] dark:bg-[#fff1e7]/10"
          iconColor="text-[#f47b32]"
        />
        <StatMetricCard
          label="RESOLVED CASES"
          value={resolvedCases}
          subtitle="Completed and closed cases"
          subBadge="RESOLVED"
          icon={ShieldCheck}
          iconBg="bg-[#edfdf7] dark:bg-[#064e3b]/30"
          iconColor="text-[#087a69] dark:text-[#34d399]"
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

      {/* Active Cases Registry — full visibility for the administrator */}
      <div className="animate-slide-up-delay-2">
        <SectionCard>
          <SectionHeader
            icon={Scale}
            title="Active Cases"
            subtitle="All cases currently open in the disciplinary registry"
            badge={<StatusBadge variant="watchlist">{activeCasesList.length} OPEN</StatusBadge>}
            action={
              <button
                type="button"
                onClick={() => navigate('/admin/cases')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors"
              >
                <span>View All Cases</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          />

          <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
            {activeCasesList.map((c) => (
              <div
                key={c.id}
                onClick={() => navigate(`/admin/cases/${encodeURIComponent(c.id)}`)}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors cursor-pointer group"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
                      #{c.id}
                    </span>
                    <ViolationBadge
                      label={c.violationClass || c.categoryName}
                      tone={c.violationTone || (c.severity === 'CRITICAL' ? 'red' : 'blue')}
                    />
                    {getStatusBadge(c.status)}
                  </div>
                  <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] truncate">
                    {c.studentName || 'Unknown Student'}
                    <span className="font-medium text-[#2563eb] dark:text-[#60a5fa]"> • {c.usn || c.studentId}</span>
                  </p>
                  <div className="flex items-center gap-4 text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd]" />
                      Reported: {new Date(c.createdAt).toLocaleDateString()}
                    </span>
                    <span>{c.department || 'General'}</span>
                    {c.hearingScheduled && (
                      <span className="font-semibold text-[#f47b32]">Hearing: {c.hearingScheduled}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                  <span className="text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors">
                    Open Review
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#0b2568] dark:text-[#93c5fd] group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            ))}

            {activeCasesList.length === 0 && (
              <div className="p-8 text-center">
                <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">No active cases</p>
                <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto mt-1">
                  All disciplinary cases are resolved or closed. New reports submitted by faculty will appear here.
                </p>
              </div>
            )}
          </div>
        </SectionCard>
      </div>

      {/* Main Admin Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-slide-up-delay-3">
        {/* User Management */}
        <SectionCard className="p-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[6px] bg-[#eef4ff] dark:bg-[#282828] border border-[#d6e3f8] dark:border-[#383838] flex items-center justify-center text-[#08215c] dark:text-[#93c5fd]">
                  <Users className="w-4 h-4 text-[#08215c] dark:text-[#93c5fd]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#08215c] dark:text-[#f1f5f9]">
                    Registry Roster & Access Control
                  </h2>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Institutional roles and credential assignments</p>
                </div>
              </div>
            </div>
            <p className="text-xs text-[#556987] dark:text-[#94a3b8] leading-relaxed">
              Maintain institutional credentials for Dean of Student Affairs, Faculty Proctors, Discipline Ethics Board members, and student respondent directories.
            </p>
          </div>

          <div className="pt-4 mt-4 border-t border-[#333333] flex justify-end">
            <button
              type="button"
              onClick={() => navigate('/admin/users')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors"
            >
              <span>Manage User Directory</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </SectionCard>

        {/* System Settings */}
        <SectionCard className="p-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[6px] bg-[#eef4ff] dark:bg-[#282828] border border-[#d6e3f8] dark:border-[#383838] flex items-center justify-center text-[#08215c] dark:text-[#93c5fd]">
                  <Settings className="w-4 h-4 text-[#08215c] dark:text-[#93c5fd]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#08215c] dark:text-[#f1f5f9]">
                    Governance Rules & Categories
                  </h2>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Violation codification & dispatch triggers</p>
                </div>
              </div>
            </div>
            <p className="text-xs text-[#556987] dark:text-[#94a3b8] leading-relaxed">
              Configure code of conduct severities, violation classes, hearing chamber dockets, and automatic parental notice dispatch workflows.
            </p>
          </div>

          <div className="pt-4 mt-4 border-t border-[#333333] flex justify-end">
            <button
              type="button"
              onClick={() => navigate('/admin/settings')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors"
            >
              <span>Configure System Parameters</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

