import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useCounsellingRecords } from '../../hooks/useData';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  StatMetricCard,
} from '../../components/institutional/DesignSystem';
import {
  User,
  Clock,
  CheckCircle2,
  ArrowRight,
  Calendar
} from 'lucide-react';

export default function CounsellorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { records, loading } = useCounsellingRecords();

  if (loading) {
    return <DashboardSkeleton />;
  }

  const isFollowUpDue = (followUpDate?: string, status?: string) =>
    Boolean(followUpDate) && status !== 'COMPLETED' && new Date(followUpDate!) <= new Date(new Date().toDateString());

  const ongoing = records.filter(r => r.status === 'ONGOING');
  const completed = records.filter(r => r.status === 'COMPLETED');
  const followUpsDue = records.filter(r => isFollowUpDue(r.followUpDate, r.status))
    .sort((a, b) => new Date(a.followUpDate!).getTime() - new Date(b.followUpDate!).getTime());

  const recent = [...records]
    .sort((a, b) => new Date(b.counsellingDate).getTime() - new Date(a.counsellingDate).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-5 max-w-6xl pb-12 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">
            Counselling Desk
          </h1>
          <p className="text-xs text-[#556987] dark:text-[#a1a1aa] mt-1 font-medium">
            Student counselling sessions and follow-up tracking.
            Signed in as <span className="font-bold text-[#08215c] dark:text-[#f5f5f5]">{user?.fullName}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/counsellor/records')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors shrink-0 self-start sm:self-auto"
        >
          <span>Manage Records</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatMetricCard
          label="ONGOING SESSIONS"
          value={ongoing.length}
          subtitle="Counselling in progress"
          subBadge="ACTIVE"
          icon={User}
          iconBg="bg-[#eef4ff] dark:bg-[#282828]"
          iconColor="text-[#08215c] dark:text-[#93c5fd]"
        />
        <StatMetricCard
          label="FOLLOW-UPS DUE"
          value={followUpsDue.length}
          subtitle="Sessions needing a follow-up today or overdue"
          subBadge={followUpsDue.length > 0 ? 'ACTION NEEDED' : 'CLEAR'}
          icon={Clock}
          iconBg="bg-[#fff1e7] dark:bg-[#381c0d]"
          iconColor="text-[#f47b32]"
        />
        <StatMetricCard
          label="COMPLETED"
          value={completed.length}
          subtitle="Sessions concluded"
          subBadge="ARCHIVED"
          icon={CheckCircle2}
          iconBg="bg-[#edfdf7] dark:bg-[#06281e]"
          iconColor="text-[#087a69] dark:text-[#34d399]"
        />
      </div>

      {/* Follow-ups Due */}
      {followUpsDue.length > 0 && (
        <SectionCard>
          <SectionHeader
            icon={Clock}
            title="Follow-ups Due"
            subtitle="Ongoing sessions whose follow-up date has arrived or passed"
            badge={<StatusBadge variant="watchlist">{followUpsDue.length} DUE</StatusBadge>}
          />
          <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
            {followUpsDue.slice(0, 5).map((r) => (
              <div key={r.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] truncate">
                    {r.studentName} <span className="text-[#2563eb] dark:text-[#60a5fa]">• {r.studentUsn}</span>
                  </p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] truncate mt-0.5">{r.reason}</p>
                </div>
                <span className="text-[11px] font-bold text-[#dc2626] dark:text-[#f87171] shrink-0 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(r.followUpDate!).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Recent Sessions */}
      <SectionCard>
        <SectionHeader
          icon={User}
          title="Recent Counselling Sessions"
          badge={
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#a1a1aa] bg-[#f1f5f9] dark:bg-[#262626] px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838]">
              {records.length} TOTAL
            </span>
          }
        />
        <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
          {recent.map((r) => (
            <div key={r.id} className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] truncate">
                  {r.studentName} <span className="text-[#2563eb] dark:text-[#60a5fa]">• {r.studentUsn}</span>
                </p>
                <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] truncate">{r.reason}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(r.counsellingDate).toLocaleDateString()}
                </span>
                <StatusBadge variant={r.status === 'COMPLETED' ? 'verified' : 'pending'}>
                  {r.status}
                </StatusBadge>
              </div>
            </div>
          ))}

          {recent.length === 0 && (
            <div className="p-10 text-center">
              <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">No counselling sessions recorded</p>
              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto mt-1">
                Sessions you record will appear here. Use "Manage Records" to add the first session.
              </p>
            </div>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
