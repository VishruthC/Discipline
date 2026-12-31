import React, { useMemo, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCases, useParentMeetings } from '../../hooks/useData';
import { summariseParentMeetings } from '../../lib/parentMeetings';
import { actionOverdueDays, isActionOverdue } from '../../lib/disciplineActions';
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
  ArrowRight,
  ChevronDown,
  Clock,
  Building2,
  CheckCircle2,
  RotateCcw
} from 'lucide-react';
import { Case, CaseStatus } from '../../types';

// ── Workflow definitions ────────────────────────────────────────────────
// Mirrors the definitions used across the application so every screen
// classifies the same case the same way. Nothing here is inferred: each
// status comes from the CaseStatus union in src/types.

// Closed cases are never counted as open.
const CLOSED_STATUSES: CaseStatus[] = ['RESOLVED', 'REJECTED', 'WITHDRAWN'];

// "Under review" means the case has actually entered institutional review.
// REPORTED (awaiting HOD intake), AWAITING_STUDENT_RESPONSE (awaiting the
// student) and ACTION_ASSIGNED (decision issued, pending completion) are open
// but are NOT under review — a case is never counted as under review simply
// because it has not been closed.
const UNDER_REVIEW_STATUSES: CaseStatus[] = ['HOD_REVIEW', 'STUDENT_RESPONSE_SUBMITTED', 'COMMITTEE_REVIEW'];

const isOpen = (c: Case) => !CLOSED_STATUSES.includes(c.status);
const isUnderReview = (c: Case) => UNDER_REVIEW_STATUSES.includes(c.status);
const isSerious = (c: Case) => c.severity === 'MAJOR' || c.severity === 'CRITICAL';
const departmentOf = (c: Case) => (c.department || '').trim() || 'Unassigned';

// Overdue follow-ups can only be reported when a case actually carries a
// disciplinary-action deadline. The committee records one when it sets a
// compliance date; an action without a deadline is unmeasured, not overdue.

const statusLabel = (status: CaseStatus) => status.replace(/_/g, ' ');

// ── Action Required model ───────────────────────────────────────────────
// One entry per case, ranked by how urgently it needs institutional
// attention. A case that qualifies for several reasons is presented once
// with a combined reason instead of repeated entries.
interface ActionItem {
  case: Case;
  rank: number;
  reason: string;
  overdueDays: number | null;
}

function buildActionItems(openCases: Case[]): ActionItem[] {
  const items: ActionItem[] = [];

  for (const c of openCases) {
    const overdueDays = actionOverdueDays(c);
    const overdueNote =
      overdueDays !== null
        ? `follow-up overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}`
        : '';

    let rank: number | null = null;
    let reason = '';

    if (c.severity === 'CRITICAL') {
      rank = 1;
      reason = `Critical severity — open case requiring institutional attention${overdueNote ? `, ${overdueNote}` : ''}`;
    } else if (c.severity === 'MAJOR') {
      rank = 2;
      reason = `Major severity — open case requiring institutional attention${overdueNote ? `, ${overdueNote}` : ''}`;
    } else if (overdueDays !== null) {
      rank = 3;
      reason = `Disciplinary action pending — ${overdueNote}`;
    } else if (c.status === 'REPORTED') {
      rank = 4;
      reason = 'Awaiting HOD review';
    } else if (c.status === 'HOD_REVIEW') {
      rank = 5;
      reason = 'Under HOD review';
    } else if (c.status === 'STUDENT_RESPONSE_SUBMITTED') {
      rank = 6;
      reason = 'Awaiting committee recommendation';
    } else if (c.status === 'COMMITTEE_REVIEW') {
      rank = 7;
      reason = 'Under discipline committee review';
    } else if (c.status === 'ACTION_ASSIGNED') {
      // The committee records its decision directly (ACTION_ASSIGNED ->
      // RESOLVED); the schema has no separate "recommendation awaiting
      // decision" state, so an assigned action is reported as pending
      // completion rather than as a decision awaiting the Principal.
      rank = 8;
      reason = `Disciplinary action assigned — ${c.disciplinaryAction?.actionTypeName || 'action pending completion'}`;
    }
    // AWAITING_STUDENT_RESPONSE and WITHDRAWN/closed cases produce no action
    // item: the institution is waiting on the student, not on staff action.

    if (rank !== null) {
      items.push({ case: c, rank, reason, overdueDays });
    }
  }

  return items.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    if (a.overdueDays !== b.overdueDays) {
      const aDays = a.overdueDays ?? -1;
      const bDays = b.overdueDays ?? -1;
      if (aDays !== bDays) return bDays - aDays;
    }
    return new Date(a.case.incidentDate || a.case.createdAt).getTime() - new Date(b.case.incidentDate || b.case.createdAt).getTime();
  });
}

// ── Department oversight model ──────────────────────────────────────────
interface DepartmentSummary {
  department: string;
  open: number;
  underReview: number;
  serious: number;
  overdue: number;
  cases: Case[];
}

function buildDepartmentSummary(openCases: Case[], allCases: Case[]): DepartmentSummary[] {
  const byDepartment = new Map<string, Case[]>();

  for (const c of openCases) {
    const dept = departmentOf(c);
    const list = byDepartment.get(dept);
    if (list) {
      list.push(c);
    } else {
      byDepartment.set(dept, [c]);
    }
  }

  return Array.from(byDepartment.entries())
    .map(([department, deptCases]) => ({
      department,
      open: deptCases.length,
      underReview: deptCases.filter(isUnderReview).length,
      serious: deptCases.filter(isSerious).length,
      // A resolved case can still carry an unmet action, so overdue follow-ups
      // are counted across the department's whole register.
      overdue: allCases.filter(
        (c) => departmentOf(c) === department && isActionOverdue(c)
      ).length,
      cases: deptCases.sort(
        (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
      ),
    }))
    .sort((a, b) => b.open - a.open || a.department.localeCompare(b.department));
}

const ACTION_LIST_LIMIT = 8;

export default function PrincipalDashboard() {
  const { user } = useAuth();
  const { cases, loading, error, refresh } = useCases();
  const { meetings, error: meetingsError } = useParentMeetings();
  const [selectedCase, setSelectedCase] = useState<Case | null>(null);
  const [expandedDepartment, setExpandedDepartment] = useState<string | null>(null);

  const activeCases = useMemo(
    () => cases.filter(c => c.status !== 'RESOLVED' && c.status !== 'REJECTED' && c.status !== 'WITHDRAWN'),
    [cases]
  );

  const seriousActive = useMemo(
    () =>
      activeCases
        .filter(isSerious)
        .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()),
    [activeCases]
  );

  const actionItems = useMemo(() => buildActionItems(activeCases), [activeCases]);
  const departments = useMemo(() => buildDepartmentSummary(activeCases, cases), [activeCases, cases]);

  const recentActivity = useMemo(
    () =>
      [...cases]
        .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
        .slice(0, 5),
    [cases]
  );

  if (loading) {
    return <DashboardSkeleton />;
  }

  // Existing metric definitions, preserved exactly as they were.
  const underReview = activeCases.filter(isUnderReview).length;
  const resolvedCases = cases.filter(c => c.status === 'RESOLVED').length;
  const hasAnyCases = cases.length > 0;
  const meetingSummary = summariseParentMeetings(meetings);

  const openCase = (c: Case) => setSelectedCase(c);
  const toggleDepartment = (dept: string) =>
    setExpandedDepartment(prev => (prev === dept ? null : dept));

  // Compact case list used when a department row is expanded. Deliberately
  // limited to case reference, category, severity and status — no cross-
  // department dumping of student details; full detail stays behind the
  // read-only case dialog.
  const renderDepartmentCases = (dept: DepartmentSummary) => (
    <div className="space-y-1.5 py-1">
      {dept.cases.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => openCase(c)}
          className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 text-left px-3 py-2 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#edf2f9] dark:border-[#2a2a2a] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
        >
          <span className="flex items-center gap-2 flex-wrap min-w-0">
            <span className="text-[11px] font-bold text-[#08215c] dark:text-[#93c5fd] font-mono">#{c.id}</span>
            <span className="text-[11px] text-[#08215c] dark:text-[#f5f5f5] font-medium truncate">
              {c.violationClass || c.categoryName || 'Disciplinary case'}
            </span>
          </span>
          <span className="flex items-center gap-1.5 shrink-0">
            <StatusBadge variant={c.severity === 'CRITICAL' ? 'urgent' : c.severity === 'MAJOR' ? 'watchlist' : 'neutral'}>
              {c.severity}
            </StatusBadge>
            <StatusBadge variant="neutral">{statusLabel(c.status)}</StatusBadge>
          </span>
        </button>
      ))}
    </div>
  );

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

      {/* Load failure — never rendered as a successful zero count */}
      {error && (
        <div
          role="alert"
          className="p-4 bg-[#feeef0] dark:bg-[#3b1219]/60 border border-[#fecdd3] dark:border-[#7f1d1d] rounded-[6px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#b91c1c] dark:text-[#f87171] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-[#b91c1c] dark:text-[#fca5a5]">Case records could not be loaded</p>
              <p className="text-[11px] text-[#7f1d1d] dark:text-[#fecaca] mt-0.5">
                Oversight figures are unavailable until the record service responds. No counts are shown rather than
                reporting zeros.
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

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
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

      {!error && hasAnyCases && (
        <>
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
                <button
                  key={c.id}
                  type="button"
                  onClick={() => openCase(c)}
                  className="w-full text-left p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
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
                        {c.reporterName || 'Faculty'} • {departmentOf(c)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                    <StatusBadge variant="neutral">{statusLabel(c.status)}</StatusBadge>
                    <span className="text-[11px] font-bold text-[#0b2568] dark:text-[#93c5fd] whitespace-nowrap">VIEW CASE</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#0b2568] dark:text-[#93c5fd] group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              ))}

              {seriousActive.length === 0 && (
                <div className="p-10 text-center">
                  <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">No serious active cases</p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto mt-1">
                    There are currently no open cases of major or critical severity. All reported incidents are being
                    handled at the appropriate stage.
                  </p>
                </div>
              )}
            </div>
          </SectionCard>

          {/* Action Required */}
          <SectionCard>
            <SectionHeader
              icon={AlertTriangle}
              title="Action Required"
              subtitle="Matters awaiting institutional attention, in priority order"
              badge={
                actionItems.length > 0 ? (
                  <StatusBadge variant="urgent">{actionItems.length} ITEM{actionItems.length === 1 ? '' : 'S'}</StatusBadge>
                ) : (
                  <StatusBadge variant="verified">ALL CLEAR</StatusBadge>
                )
              }
            />

            <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
              {actionItems.slice(0, ACTION_LIST_LIMIT).map((item) => (
                <button
                  key={item.case.id}
                  type="button"
                  onClick={() => openCase(item.case)}
                  className="w-full text-left p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
                        #{item.case.id}
                      </span>
                      <span className="text-[11px] font-semibold text-[#b91c1c] dark:text-[#fca5a5]">{item.reason}</span>
                    </div>
                    <p className="text-xs font-medium text-[#08215c] dark:text-[#f5f5f5] truncate">
                      {item.case.violationClass || item.case.categoryName || 'Disciplinary case'}
                    </p>
                    <div className="flex items-center gap-3 sm:gap-4 text-[11px] text-[#64748b] dark:text-[#a1a1aa] flex-wrap">
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd]" />
                        {departmentOf(item.case)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd]" />
                        Incident {new Date(item.case.incidentDate).toLocaleDateString()}
                      </span>
                      {item.overdueDays !== null && (
                        <span className="flex items-center gap-1 font-semibold text-[#b91c1c] dark:text-[#f87171]">
                          <Clock className="w-3.5 h-3.5" />
                          {item.overdueDays} day{item.overdueDays === 1 ? '' : 's'} overdue
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start lg:self-auto">
                    <StatusBadge
                      variant={
                        item.case.severity === 'CRITICAL'
                          ? 'urgent'
                          : item.case.severity === 'MAJOR'
                          ? 'watchlist'
                          : 'neutral'
                      }
                    >
                      {item.case.severity}
                    </StatusBadge>
                    <StatusBadge variant="neutral">{statusLabel(item.case.status)}</StatusBadge>
                    <ArrowRight className="w-3.5 h-3.5 text-[#0b2568] dark:text-[#93c5fd] group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              ))}

              {actionItems.length === 0 && (
                <div className="p-10 text-center">
                  <CheckCircle2 className="w-6 h-6 text-[#087a69] dark:text-[#34d399] mx-auto mb-2" aria-hidden="true" />
                  <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">No action required right now.</p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto mt-1">
                    All currently tracked items are up to date. New items requiring attention will appear here.
                  </p>
                </div>
              )}

              {actionItems.length > ACTION_LIST_LIMIT && (
                <div className="px-5 py-3 border-t border-[#edf2f9] dark:border-[#333333] bg-[#fafcff] dark:bg-[#202020]">
                  <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
                    Showing the {ACTION_LIST_LIMIT} most urgent of {actionItems.length} items requiring attention.
                  </p>
                </div>
              )}
            </div>
          </SectionCard>

          {/* Department Overview */}
          <SectionCard>
            <SectionHeader
              icon={Building2}
              title="Department Overview"
              subtitle="Open discipline activity by department, derived from live case records"
              badge={
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#a1a1aa] bg-[#f1f5f9] dark:bg-[#262626] px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838]">
                  {departments.length} DEPARTMENTS
                </span>
              }
            />

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#e6edf8] dark:border-[#333333] bg-[#f8fafc] dark:bg-[#202020] text-[10px] font-bold text-[#556987] dark:text-[#a1a1aa] uppercase tracking-wider">
                    <th scope="col" className="py-2.5 px-5">Department</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Open</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Under review</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Serious</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Overdue follow-ups</th>
                    <th scope="col" className="py-2.5 px-5 text-right"><span className="sr-only">Inspect</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
                  {departments.map((dept) => {
                    const isExpanded = expandedDepartment === dept.department;
                    return [
                      <tr key={`row-${dept.department}`} className="hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors">
                        <td className="py-3 px-5">
                          <button
                            type="button"
                            onClick={() => toggleDepartment(dept.department)}
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa] rounded"
                          >
                            <ChevronDown
                              className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : '-rotate-90'}`}
                              aria-hidden="true"
                            />
                            {dept.department}
                          </button>
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-[#08215c] dark:text-[#f5f5f5] tabular-nums">{dept.open}</td>
                        <td className="py-3 px-3 text-right tabular-nums text-[#556987] dark:text-[#a1a1aa]">{dept.underReview}</td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className={dept.serious > 0 ? 'font-bold text-[#b91c1c] dark:text-[#fca5a5]' : 'text-[#64748b] dark:text-[#94a3b8]'}>
                            {dept.serious}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-[#556987] dark:text-[#a1a1aa]">{dept.overdue}</td>
                        <td className="py-3 px-5 text-right">
                          <span className="text-[10px] font-bold text-[#0b2568] dark:text-[#93c5fd]">
                            {isExpanded ? 'HIDE' : 'INSPECT'}
                          </span>
                        </td>
                      </tr>,
                      isExpanded ? (
                        <tr key={`detail-${dept.department}`}>
                          <td colSpan={6} className="px-5 pb-4 pt-1">
                            {renderDepartmentCases(dept)}
                          </td>
                        </tr>
                      ) : null,
                    ];
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked rows */}
            <div className="md:hidden divide-y divide-[#edf2f9] dark:divide-[#333333]">
              {departments.map((dept) => {
                const isExpanded = expandedDepartment === dept.department;
                return (
                  <div key={dept.department} className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleDepartment(dept.department)}
                      aria-expanded={isExpanded}
                      className="w-full flex items-center justify-between gap-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa] rounded"
                    >
                      <span className="flex items-center gap-1.5 text-xs font-bold text-[#08215c] dark:text-[#f5f5f5]">
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : '-rotate-90'}`}
                          aria-hidden="true"
                        />
                        {dept.department}
                      </span>
                      <span className="text-[11px] tabular-nums text-[#556987] dark:text-[#a1a1aa]">
                        {dept.open} open • {dept.underReview} review
                        {dept.serious > 0 ? ` • ${dept.serious} serious` : ''}
                        {dept.overdue > 0 ? ` • ${dept.overdue} overdue` : ''}
                      </span>
                    </button>
                    {isExpanded && <div className="mt-2">{renderDepartmentCases(dept)}</div>}
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3 border-t border-[#edf2f9] dark:border-[#333333] bg-[#fafcff] dark:bg-[#202020]">
              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
                Open = not resolved, rejected or withdrawn. Under review = HOD review, student response submitted or
                committee review. Counts reflect recorded cases only.
              </p>
            </div>
          </SectionCard>

          {/* Recent activity — fills the desk when no serious cases are open */}
          {seriousActive.length === 0 && (
            <SectionCard>
              <SectionHeader
                icon={Clock}
                title="Recent Case Activity"
                subtitle="Most recently updated records on the registry"
                badge={
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#087a69] dark:text-[#34d399] bg-[#edfdf7] dark:bg-[#064e3b]/40 px-2 py-0.5 rounded border border-[#bbf7d0] dark:border-[#065f46]">
                    LIVE RECORDS
                  </span>
                }
              />
              <div className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
                {recentActivity.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openCase(c)}
                    className="w-full text-left px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#2563eb] dark:focus-visible:ring-[#60a5fa]"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] font-bold text-[#08215c] dark:text-[#93c5fd] font-mono">#{c.id}</span>
                      <span className="text-[11px] text-[#08215c] dark:text-[#f5f5f5] truncate">
                        {c.violationClass || c.categoryName || 'Disciplinary case'}
                      </span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <StatusBadge variant="neutral">{statusLabel(c.status)}</StatusBadge>
                      <span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
                        {new Date(c.updatedAt || c.createdAt).toLocaleDateString()}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </SectionCard>
          )}
        </>
      )}

      {/* No discipline cases on record at all — distinct from "no serious cases" */}
      {!error && !hasAnyCases && (
        <SectionCard>
          <SectionHeader
            icon={ShieldCheck}
            title="No Discipline Cases on Record"
            badge={<StatusBadge variant="neutral">EMPTY REGISTRY</StatusBadge>}
          />
          <div className="p-10 text-center">
            <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">No discipline cases have been recorded yet</p>
            <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto mt-1">
              There are no cases on the registry, so there is nothing requiring attention and no departmental activity
              to compare. This state differs from a registry where routine cases exist but none are serious.
            </p>
          </div>
        </SectionCard>
      )}

      {/* Case Details — the existing read-only inspection view for this role */}
      {selectedCase && (
        <CaseDetailsModal caseData={selectedCase} onClose={() => setSelectedCase(null)} />
      )}
    </div>
  );
}
