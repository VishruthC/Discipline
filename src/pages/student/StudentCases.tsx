import React, { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCases } from '../../hooks/useData';
import { useAuth } from '../../contexts/AuthContext';
import { isOwnCase } from '../../lib/utils';
import {
  STUDENT_CASE_FILTERS,
  StudentCaseFilter,
  caseStatusShortLabel,
  formatDate,
  hearingOf,
  isResponseRequested,
  matchesStudentFilter,
  studentFilterCounts,
} from '../../lib/studentCases';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  ViolationBadge,
} from '../../components/institutional/DesignSystem';
import { AlertTriangle, Calendar, RotateCcw, ShieldCheck, ArrowRight } from 'lucide-react';

const casePath = (id: string) => `/student/cases/${encodeURIComponent(id)}`;

const isFilter = (value: string | null): value is StudentCaseFilter =>
  STUDENT_CASE_FILTERS.some((f) => f.id === value);

const severityVariant = (severity: string) =>
  severity === 'CRITICAL' ? 'urgent' : severity === 'MAJOR' ? 'watchlist' : 'neutral';

export default function StudentCases() {
  const { user } = useAuth();
  const { cases, loading, error, refresh } = useCases();
  const [searchParams, setSearchParams] = useSearchParams();

  // Filter arrives from the dashboard summary cards (existing route, query only).
  const filterParam = searchParams.get('filter');
  const activeFilter: StudentCaseFilter = isFilter(filterParam) ? filterParam : 'all';

  // RBAC: a student only ever sees cases filed against them.
  const myCases = useMemo(() => cases.filter((c) => isOwnCase(c, user)), [cases, user]);

  // Counts and results come from this same list — no second query.
  const counts = useMemo(() => studentFilterCounts(myCases), [myCases]);
  const visibleCases = useMemo(
    () =>
      myCases
        .filter((c) => matchesStudentFilter(c, activeFilter))
        .sort((a, b) => new Date(b.incidentDate || b.createdAt).getTime() - new Date(a.incidentDate || a.createdAt).getTime()),
    [myCases, activeFilter]
  );

  const selectFilter = (next: StudentCaseFilter) => {
    if (next === 'all') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ filter: next }, { replace: true });
    }
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-5 max-w-5xl pb-12 animate-slide-up">
      {/* Header */}
      <div className="border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
        <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">My Cases</h1>
        <p className="text-xs text-[#556987] dark:text-[#a1a1aa] mt-1 font-medium">
          View your reported incidents, case progress, responses, and recorded outcomes.
        </p>
      </div>

      {/* Load failure — never shown as "no cases" */}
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
                Nothing is shown here until the record service responds — this is not the same as having no cases.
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

      {!error && myCases.length === 0 && (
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

      {!error && myCases.length > 0 && (
        <>
          {/* Filters — counts derived from the same list shown below */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#333333] rounded-[8px] w-full sm:w-auto sm:inline-flex">
            {STUDENT_CASE_FILTERS.map((f) => {
              const isActive = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => selectFilter(f.id)}
                  aria-pressed={isActive}
                  className={`px-3 py-1.5 text-xs font-bold rounded-[6px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa] ${
                    isActive
                      ? 'bg-[#0b2568] dark:bg-[#333333] text-white'
                      : 'text-[#475569] dark:text-[#a1a1aa] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] hover:text-[#08215c] dark:hover:text-[#f5f5f5]'
                  }`}
                >
                  {f.label}
                  <span className={`ml-1.5 tabular-nums ${isActive ? 'text-white/80' : 'text-[#94a3b8]'}`}>
                    {counts[f.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <SectionCard>
            <SectionHeader
              icon={Calendar}
              title={
                activeFilter === 'all'
                  ? 'All Cases'
                  : STUDENT_CASE_FILTERS.find((f) => f.id === activeFilter)?.label || 'Cases'
              }
              subtitle={`${visibleCases.length} case${visibleCases.length === 1 ? '' : 's'} in this view`}
              badge={
                activeFilter === 'awaiting' && visibleCases.length > 0 ? (
                  <StatusBadge variant="urgent">RESPONSE NEEDED</StatusBadge>
                ) : undefined
              }
            />

            <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
              {visibleCases.map((c) => {
                const hearing = hearingOf(c);
                return (
                  <Link
                    key={c.id}
                    to={casePath(c.id)}
                    className="block px-4 sm:px-5 py-4 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838] font-mono">
                            #{c.id}
                          </span>
                          <ViolationBadge
                            label={c.violationClass || c.categoryName}
                            tone={c.violationTone || (c.severity === 'CRITICAL' ? 'red' : 'blue')}
                          />
                          <StatusBadge variant={severityVariant(c.severity)}>{c.severity}</StatusBadge>
                          {isResponseRequested(c) && <StatusBadge variant="urgent">RESPONSE NEEDED</StatusBadge>}
                          {hearing && <StatusBadge variant="room">HEARING SCHEDULED</StatusBadge>}
                        </div>
                        <div className="flex items-center gap-4 text-[11px] text-[#64748b] dark:text-[#a1a1aa] flex-wrap">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd]" aria-hidden="true" />
                            Incident {formatDate(c.incidentDate)}
                          </span>
                          <span>Last updated {formatDate(c.updatedAt || c.createdAt)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-start lg:self-auto">
                        <StatusBadge variant="neutral">{caseStatusShortLabel(c.status)}</StatusBadge>
                        <ArrowRight className="w-3.5 h-3.5 text-[#0b2568] dark:text-[#93c5fd]" aria-hidden="true" />
                      </div>
                    </div>
                  </Link>
                );
              })}

              {visibleCases.length === 0 && (
                <div className="p-10 text-center">
                  <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">
                    No cases match this filter
                  </p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] mt-1">
                    You have cases on record, but none in this view. Choose another filter to see them.
                  </p>
                </div>
              )}
            </div>
          </SectionCard>
        </>
      )}
    </div>
  );
}