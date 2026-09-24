import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCases, useUsers } from '../../hooks/useData';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import { SectionCard, SectionHeader, StatMetricCard } from '../../components/institutional/DesignSystem';
import { Users, Settings, Activity, ShieldCheck, ArrowRight, UserPlus, Sliders, Database } from 'lucide-react';

export default function AdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { cases, loading } = useCases();
  const { users, loading: usersLoading } = useUsers();

  if (loading || usersLoading) {
    return <DashboardSkeleton />;
  }

  const totalUsers = users.length;
  const activeCases = cases.filter(c => c.status !== 'RESOLVED' && c.status !== 'REJECTED').length;
  const resolvedCases = cases.filter(c => c.status === 'RESOLVED').length;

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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-slide-up-delay-1">
        <StatMetricCard
          label="TOTAL USERS"
          value={totalUsers}
          subtitle="Students, teachers & staff"
          subBadge="ACTIVE"
          icon={Users}
        />
        <StatMetricCard
          label="ACTIVE CASES"
          value={activeCases}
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
      </div>

      {/* Main Admin Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-slide-up-delay-2">
        {/* User Management */}
        <SectionCard className="p-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[6px] bg-[#eef4ff] dark:bg-[#162648] border border-[#d6e3f8] dark:border-[#1e3a8a] flex items-center justify-center text-[#08215c] dark:text-[#93c5fd]">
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
                <div className="w-8 h-8 rounded-[6px] bg-[#eef4ff] dark:bg-[#162648] border border-[#d6e3f8] dark:border-[#1e3a8a] flex items-center justify-center text-[#08215c] dark:text-[#93c5fd]">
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

