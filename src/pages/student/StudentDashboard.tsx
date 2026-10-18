import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCases } from '../../hooks/useData';
import { isOwnCase } from '../../lib/utils';
import {
  caseStatusShortLabel,
  followUpOf,
  formatDate,
  hearingOf,
  isOpenCase,
  isResolvedCase,
  isResponseRequested,
} from '../../lib/studentCases';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  ViolationBadge,
  StatMetricCard,
} from '../../components/institutional/DesignSystem';
import {
  AlertTriangle,
  Clock,
  Calendar,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  ShieldCheck,
  Building2,
} from 'lucide-react';

const casePath = (id: string) => `/student/cases/${encodeURIComponent(id)}`;

const severityVariant = (severity: string) =>
  severity === 'CRITICAL' ? 'urgent' : severity === 'MAJOR' ? 'watchlist' : 'neutral';

export default function StudentDashboard() {
  const { user } = useAuth();
  const { cases, loading, error, refresh } = useCases();

  // RBAC: a student only ever sees cases filed against them.
  const myCases = useMemo(() => cases.filter((c) => isOwnCase(c, user)), [cases, user]);

  const activeCases = useMemo(() => myCases.filter(isOpenCase), [myCases]);
  const resolvedCases = useMemo(() => myCases.filter(isResolvedCase), [myCases]);
  // Genuine student actions only: the workflow explicitly requested a written
  // explanation and none has been submitted.
  const actionsRequired = useMemo(
    () =>
      myCases
        .filter(isResponseRequested)
        .sort(
          (a, b) =>
            new Date(a.incidentDate || a.createdAt).getTime() - new Date(b.incidentDate || b.createdAt).getTime()
        ),
    [myCases]
  );

  const hearings = useMemo(
    () => myCases.filter((c) => hearingOf(c)).map((c) => ({ case: c, hearing: hearingOf(c)! })),
    [myCases]
  );
  const followUps = useMemo(
    () => myCases.filter((c) => followUpOf(c)).map((c) => ({ case: c, followUp: followUpOf(c)! })),
    [myCases]
  );

  const recentCases = useMemo(
    () =>
      [...myCases]
        .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
        .slice(0, 5),
    [myCases]
  );

  if (loading) {
    return <DashboardSkeleton />;
  }

  const hasAnyCases = myCases.length > 0;

  return (
    <div className="space-y-5 max-w-5xl pb-12 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">
            My Discipline Dashboard
          </h1>
          <p className="text-xs text-[#556987] dark:text-[#a1a1aa] mt-1 font-medium max-w-2xl">
            View your case updates, respond to requests, and keep track of upcoming follow-ups.
          </p>
          <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-1">
            Signed in as <span className="font-bold text-[#08215c] dark:text-[#f5f5f5]">{user?.fullName}</span>
            {' · '}
            Student ID:{' '}
            <span className="font-semibold text-[#08215c] dark:text-[#93c5fd]">
              {user?.identifier || 'Not set on your account'}
            </span>
          </p>
        </div>

        {user?.status && (
          <span className="text-[11px] font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2.5 py-1 rounded-[6px] border border-[#d6e3f8] dark:border-[#383838] shrink-0 self-start">
            {user.status.toUpperCase()}
          </span>
        )}
      </div>

      {/* Load failure — never presented as "no cases" */}
      {error && (
        <div
          role="alert"
          className="p-4 bg-[#feeef0] dark:bg-[#3b1219]/60 border border-[#fecdd3] dark:border-[#7f1d1d] rounded-[6px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#b91c1c] dark:text-[#f87171] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-[#b91c1c] dark:text-[#fca5a5]">
                We couldn't load your cases. Please try again.
              </p>
              <p className="text-[11px] text-[#7f1d1d] dark:text-[#fecaca] mt-0.5">
                Your dashboard is showing nothing until the record service responds — this is not the same as having no
                cases.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => refresh?.()}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-[6px] border border-[#fecdd3] dark:border-[#7f1d1d] text-[#b91c1c] dark:text-[#fca5a5] hover:bg-[#fee2e2] dark:hover:bg-[#7f1d1d]/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#b91c1c]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Summary cards — each opens the matching filtered view */}
      {!error && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            to="/student/cases?filter=active"
            aria-label={`View your active cases (${activeCases.length})`}
            className="block rounded-[12px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
          >
            <StatMetricCard
              label="ACTIVE CASES"
              value={activeCases.length}
              subtitle="Open on your record"
              subBadge={activeCases.length > 0 ? 'IN PROGRESS' : 'NONE'}
              icon={AlertTriangle}
              iconBg="bg-[#fff1e7] dark:bg-[#381c0d]"
              iconColor="text-[#f47b32]"
            />
          </Link>

          <Link
            to="/student/cases?filter=awaiting"
            aria-label={`View cases awaiting your response (${actionsRequired.length})`}
            className="block rounded-[12px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
          >
            <StatMetricCard
              label="ACTION REQUIRED"
              value={actionsRequired.length}
              subtitle={actionsRequired.length > 0 ? 'Your response is requested' : 'Nothing needed from you'}
              subBadge={actionsRequired.length > 0 ? 'RESPOND' : 'CLEAR'}
              icon={Clock}
              iconBg="bg-[#feeef0] dark:bg-[#381219]"
              iconColor="text-[#dc2626] dark:text-[#f87171]"
            />
          </Link>

          <Link
            to="/student/cases?filter=resolved"
            aria-label={`View your resolved cases (${resolvedCases.length})`}
            className="block rounded-[12px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
          >
            <StatMetricCard
              label="RESOLVED CASES"
              value={resolvedCases.length}
              subtitle="Cases concluded on your record"
              subBadge="CLOSED"
              icon={ShieldCheck}
              iconBg="bg-[#edfdf7] dark:bg-[#06281e]"
              iconColor="text-[#087a69] dark:text-[#34d399]"
            />
          </Link>
        </div>
      )}

      {/* Action Required */}
      {!error && hasAnyCases && (
        <SectionCard>
          <SectionHeader
            icon={Clock}
            title="Action Required"
            subtitle="What the college currently needs from you"
            badge={
              actionsRequired.length > 0 ? (
                <StatusBadge variant="urgent">
                  {actionsRequired.length} ITEM{actionsRequired.length === 1 ? '' : 'S'}
                </StatusBadge>
              ) : (
                <StatusBadge variant="verified">ALL CLEAR</StatusBadge>
              )
            }
          />

          <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
            {actionsRequired.map((c) => (
              <Link
                key={c.id}
                to={casePath(c.id)}
                className="block px-4 sm:px-5 py-4 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
                        #{c.id}
                      </span>
                      <StatusBadge variant={severityVariant(c.severity)}>{c.severity}</StatusBadge>
                      <span className="text-[11px] font-semibold text-[#b45309] dark:text-amber-400">
                        Written explanation requested
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] truncate">
                      {c.violationClass || c.categoryName}
                    </p>
                    <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
                      Last updated {formatDate(c.updatedAt || c.createdAt)}
                    </p>
                  </div>

                  <span className="flex items-center gap-1.5 shrink-0 text-[11px] font-bold text-[#0b2568] dark:text-[#93c5fd] self-start sm:self-auto">
                    Submit Response
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}

            {actionsRequired.length === 0 && (
              <div className="p-10 text-center">
                <CheckCircle2 className="w-6 h-6 text-[#087a69] dark:text-[#34d399] mx-auto mb-2" aria-hidden="true" />
                <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">You're all caught up.</p>
                <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] mt-1">
                  No responses or actions are currently required from you.
                </p>
              </div>
            )}
          </div>
        </SectionCard>
      )}

      {/* Hearings & follow-ups — only when real records exist */}
      {!error && (hearings.length > 0 || followUps.length > 0) && (
        <SectionCard>
          <SectionHeader
            icon={Calendar}
            title="Hearings & Follow-ups"
            subtitle="Shown only when a hearing or follow-up has been recorded on your case"
            badge={<StatusBadge variant="room">{hearings.length + followUps.length}</StatusBadge>}
          />
          <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
            {hearings.map(({ case: c, hearing }) => (
              <Link
                key={`hearing-${c.id}`}
                to={casePath(c.id)}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 sm:px-5 py-3.5 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5]">
                    <Calendar className="w-3.5 h-3.5 inline mr-1.5 align-[-2px] text-[#f47b32]" aria-hidden="true" />
                    Hearing scheduled — case #{c.id}
                  </p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] mt-0.5">
                    {hearing.when}
                    {hearing.room ? ` • ${hearing.room}` : ''}
                    {hearing.officer ? ` • ${hearing.officer}` : ''}
                  </p>
                </div>
                <StatusBadge variant="room">VIEW CASE</StatusBadge>
              </Link>
            ))}

            {followUps.map(({ case: c, followUp }) => (
              <Link
                key={`followup-${c.id}`}
                to={casePath(c.id)}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 sm:px-5 py-3.5 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5]">
                    <Clock className="w-3.5 h-3.5 inline mr-1.5 align-[-2px] text-[#f47b32]" aria-hidden="true" />
                    Follow-up due — case #{c.id}
                    {followUp.overdue && (
                      <span className="ml-2 text-[10px] font-bold uppercase text-[#b91c1c] dark:text-[#f87171]">
                        Past due
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] mt-0.5">
                    By {formatDate(followUp.deadline)} • {c.disciplinaryAction?.actionTypeName}
                  </p>
                </div>
                <StatusBadge variant="room">VIEW CASE</StatusBadge>
              </Link>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Recent case updates — the student activity surface (no notification service for this role) */}
      {!error && hasAnyCases && (
        <SectionCard>
          <SectionHeader
            icon={Building2}
            title="Recent Case Updates"
            subtitle="Your most recent case activity, taken from your case records"
            badge={
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#556987] dark:text-[#94a3b8] bg-[#f1f5f9] dark:bg-[#262626] px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838]">
                {myCases.length} TOTAL
              </span>
            }
          />

          <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
            {recentCases.map((c) => (
              <Link
                key={c.id}
                to={casePath(c.id)}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 sm:px-5 py-3.5 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
              >
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] font-mono">#{c.id}</span>
                  <ViolationBadge
                    label={c.violationClass || c.categoryName}
                    tone={c.violationTone || (c.severity === 'CRITICAL' ? 'red' : 'blue')}
                  />
                  {isResponseRequested(c) && <StatusBadge variant="watchlist">RESPONSE NEEDED</StatusBadge>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge variant="neutral">{caseStatusShortLabel(c.status)}</StatusBadge>
                  <span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
                    {formatDate(c.updatedAt || c.createdAt)}
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className="px-4 sm:px-5 py-3 border-t border-[#edf2f9] dark:border-[#333333] bg-[#fafcff] dark:bg-[#202020]">
            <Link
              to="/student/cases"
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa] rounded"
            >
              View all cases
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </SectionCard>
      )}

      {/* No cases on record at all — only after a successful load */}
      {!error && !hasAnyCases && (
        <SectionCard>
          <SectionHeader
            icon={ShieldCheck}
            title="No discipline cases to display"
            badge={<StatusBadge variant="verified">NOTHING ON RECORD</StatusBadge>}
          />
          <div className="p-10 text-center">
            <p className="text-xs text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto">
              Your case history will appear here if an incident is recorded against your student account.
            </p>
          </div>
        </SectionCard>
      )}
    </div>
  );
}