import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFacultyCases } from '../../hooks/useFacultyCases';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import { CaseDetailsModal } from '../../components/institutional/CaseDetailsModal';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  ViolationBadge,
  StatMetricCard,
  AlertBanner,
} from '../../components/institutional/DesignSystem';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  FileDown,
  FileText,
  Filter,
  Flame,
  Info,
  Plus,
  Scale,
  Search,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { Case } from '../../types';
import {
  EMPTY_FILTERS,
  FACULTY_CSV_FILENAME,
  FACULTY_SEVERITIES,
  FacultyFilters,
  applyFacultyFilters,
  buildFacultyCsv,
  countNeedsReview,
  countOpenCases,
  countRepeatStudents,
  departmentsOf,
  distinctCases,
  facultyStatusLabel,
  formatDate,
  formatDateTime,
  hasActiveFilters,
  isClosedCase,
  recentFacultyEvents,
  severityLabel,
  sortByIncidentDateDesc,
} from '../../lib/facultyCases';
import { downloadCsv } from '../../lib/csv';
import { isPermissionError } from '../../lib/errorMessages';

const PAGE_SIZE = 6;

/**
 * Faculty dashboard — the reporting officer's own desk.
 *
 * Every figure and row comes from the reports this faculty member filed
 * (Firestore rules restrict the query to them; see firestore.rules). Nothing
 * here counts, labels or exports another role's data, and a failed read is
 * shown as a failure rather than as zero cases.
 */
export default function FacultyDashboard() {
  const { cases, loading, error, refresh } = useFacultyCases();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [filters, setFilters] = useState<FacultyFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [exportMessage, setExportMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [selectedCaseForDetails, setSelectedCaseForDetails] = useState<Case | null>(null);
  const [urgentDismissed, setUrgentDismissed] = useState(false);

  const myCases = useMemo(() => distinctCases(cases), [cases]);
  const filteredCases = useMemo(
    () => sortByIncidentDateDesc(applyFacultyFilters(myCases, filters)),
    [myCases, filters]
  );
  const departments = useMemo(() => departmentsOf(myCases), [myCases]);

  // Counts are computed from the full authorised list, not the filtered view:
  // a metric card must not silently change meaning because a filter is on.
  const openCount = countOpenCases(myCases);
  const needsReviewCount = countNeedsReview(myCases);
  const repeatCount = countRepeatStudents(myCases);
  const events = useMemo(() => recentFacultyEvents(myCases, 5), [myCases]);

  // Highest-consequence open case in this member's own reports.
  const urgentCase = useMemo(
    () =>
      myCases.find(
        (c) => (c.severity === 'CRITICAL' || c.severity === 'MAJOR') && !isClosedCase(c)
      ) ?? null,
    [myCases]
  );

  const activeFilterCount =
    (filters.department !== 'ALL' ? 1 : 0) +
    (filters.severity !== 'ALL' ? 1 : 0) +
    (filters.search.trim() ? 1 : 0) +
    (filters.from || filters.to ? 1 : 0);

  const filtersApplied = hasActiveFilters(filters);

  const totalPages = Math.max(1, Math.ceil(filteredCases.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleCases = filteredCases.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const updateFilters = (patch: Partial<FacultyFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const handleExport = () => {
    if (error) {
      setExportMessage({ tone: 'error', text: 'Reports could not be loaded, so there is nothing to export.' });
      return;
    }
    const rows = filtersApplied ? filteredCases : myCases;
    const result = downloadCsv(FACULTY_CSV_FILENAME, buildFacultyCsv(rows));
    if (!result.ok) {
      setExportMessage({ tone: 'error', text: result.message });
      return;
    }
    setExportMessage({
      tone: 'success',
      text: `Exported ${rows.length} report${rows.length === 1 ? '' : 's'}${
        filtersApplied ? ' matching the current filters' : ''
      }.`,
    });
  };

  // ── LOADING ──
  if (loading) return <DashboardSkeleton />;

  // ── ERROR — an empty dashboard would read as "you have no reports" ──
  if (error) {
    return (
      <div className="space-y-4 animate-slide-up">
        <div
          role="alert"
          className="p-5 rounded-[8px] bg-[#feeef0] dark:bg-[#3b1219]/40 border border-[#fecdd3] dark:border-[#7f1d1d]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#dc2626] dark:text-[#f87171] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-[#7f1d1d] dark:text-[#fecaca]">
                Your reports could not be loaded
              </h2>
              <p className="text-xs text-[#7f1d1d] dark:text-[#fecaca] leading-relaxed">
                {isPermissionError(error)
                  ? 'Your account is not currently able to read the case register. Nothing has been lost and no report has been altered — an administrator needs to check your access before these screens will work.'
                  : 'We could not reach the case register just now. This is not an empty result — nothing is being reported as zero. Check your connection and try again.'}
              </p>
              <button
                type="button"
                onClick={() => void refresh?.()}
                className="mt-1 px-3 py-1.5 text-xs font-bold rounded-[6px] bg-[#b91c1c] dark:bg-[#7f1d1d] text-white hover:bg-[#991b1b] transition-colors cursor-pointer"
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* URGENT CASE — only ever the faculty member's own most serious open report */}
      {urgentCase && !urgentDismissed && (
        <div className="animate-slide-up">
          <AlertBanner
            categoryTag="URGENT CASE"
            refCode={urgentCase.id}
            title={`Urgent Case: ${urgentCase.violationClass || urgentCase.categoryName || 'Disciplinary case'}`}
            description={urgentCase.description}
            secondaryActionLabel="Dismiss"
            onSecondaryAction={() => setUrgentDismissed(true)}
            primaryActionLabel="View Case Details"
            onPrimaryAction={() => setSelectedCaseForDetails(urgentCase)}
          />
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-slide-up-delay-1">
        <StatMetricCard
          label="OPEN CASES"
          value={openCount.toString().padStart(2, '0')}
          badge={
            openCount > 0 ? (
              <StatusBadge variant="watchlist">IN PROGRESS</StatusBadge>
            ) : (
              <StatusBadge variant="verified">NONE OPEN</StatusBadge>
            )
          }
          subtitle="Your reports not yet closed"
          subBadge="LIVE"
          icon={Info}
          iconBg="bg-[#eef4ff] dark:bg-[#282828]"
          iconColor="text-[#08215c] dark:text-[#93c5fd]"
        />

        <StatMetricCard
          label="NEEDS REVIEW"
          value={needsReviewCount.toString().padStart(2, '0')}
          badge={
            needsReviewCount > 0 ? (
              <StatusBadge variant="pending">AWAITING ACTION</StatusBadge>
            ) : (
              <StatusBadge variant="verified">ALL CLEAR</StatusBadge>
            )
          }
          subtitle={
            needsReviewCount > 0
              ? 'Past intake, waiting on HOD, student or committee'
              : 'Nothing waiting on a decision'
          }
          subBadge="REVIEW"
          icon={Scale}
          iconBg="bg-[#fff1e7] dark:bg-[#fff1e7]/10"
          iconColor="text-[#f47b32]"
        />

        <StatMetricCard
          label="REPEAT CASES"
          value={repeatCount.toString().padStart(2, '0')}
          badge={
            repeatCount > 0 ? (
              <StatusBadge variant="urgent">ATTENTION</StatusBadge>
            ) : (
              <StatusBadge variant="verified">NONE</StatusBadge>
            )
          }
          subtitle="Students with 2 or more of your reports"
          subBadge="FOLLOW UP"
          icon={AlertTriangle}
          iconBg="bg-[#feeef0] dark:bg-[#feeef0]/10"
          iconColor="text-[#dc2626] dark:text-[#f87171]"
        />
      </div>

      <div className="space-y-4 animate-slide-up-delay-2">
        {/* ACTIONS */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#333333] rounded-[8px] overflow-x-auto max-w-full">
            {[{ id: 'ALL', label: 'All Depts' }, ...departments.map((d) => ({ id: d, label: d }))].map(
              (dept) => (
                <button
                  key={dept.id}
                  type="button"
                  aria-pressed={filters.department === dept.id}
                  onClick={() => updateFilters({ department: dept.id })}
                  className={`px-3 py-1.5 text-xs font-bold rounded-[6px] transition-colors whitespace-nowrap cursor-pointer ${
                    filters.department === dept.id
                      ? 'bg-[#0b2568] dark:bg-[#333333] text-white shadow-xs'
                      : 'text-[#475569] dark:text-[#a1a1aa] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] hover:text-[#08215c] dark:hover:text-[#f5f5f5]'
                  }`}
                >
                  {dept.label}
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleExport}
              disabled={myCases.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#333333] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] text-[#08215c] dark:text-[#f5f5f5] text-xs font-semibold shadow-xs transition-colors shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FileDown className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd]" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/faculty/report')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] bg-[#f47b32] hover:bg-[#ea6b20] text-white text-xs font-bold tracking-wide uppercase transition-colors shadow-xs shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Report Incident</span>
            </button>
          </div>
        </div>

        {exportMessage && (
          <div
            role="status"
            className={`p-2.5 rounded-[6px] border text-xs font-semibold flex items-center gap-2 ${
              exportMessage.tone === 'error'
                ? 'bg-[#feeef0] dark:bg-[#3b1219]/40 border-[#fecdd3] dark:border-[#7f1d1d] text-[#7f1d1d] dark:text-[#fecaca]'
                : 'bg-[#edfdf7] dark:bg-[#064e3b]/30 border-[#bbf7d0] dark:border-[#065f46] text-[#087a69] dark:text-[#34d399]'
            }`}
          >
            {exportMessage.tone === 'error' ? (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{exportMessage.text}</span>
          </div>
        )}

        {/* FILTER BAR */}
        <div className="bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#333333] rounded-[8px] p-2.5 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#64748b] dark:text-[#a1a1aa] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => updateFilters({ search: e.target.value })}
              placeholder="Search case ID, student name, USN or reporter…"
              aria-label="Search your reports"
              className="w-full text-xs pl-8 pr-3 py-1.5 bg-[#f8fafc] dark:bg-[#282828] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] focus:bg-white dark:focus:bg-[#282828] border border-[#e2e8f0] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] rounded-[6px] outline-none text-[#08215c] dark:text-[#f5f5f5] placeholder:text-[#64748b] dark:placeholder:text-[#71717a]"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 border border-[#e2e8f0] dark:border-[#383838] rounded-[6px] px-2.5 py-1.5 bg-[#f8fafc] dark:bg-[#282828] text-xs">
              <Filter className="w-3.5 h-3.5 text-[#64748b] dark:text-[#a1a1aa]" />
              <label htmlFor="faculty-severity" className="sr-only">
                Severity
              </label>
              <select
                id="faculty-severity"
                value={filters.severity}
                onChange={(e) => updateFilters({ severity: e.target.value })}
                className="bg-transparent text-xs text-[#08215c] dark:text-[#f5f5f5] font-semibold outline-none cursor-pointer"
              >
                <option value="ALL">All Severity Levels</option>
                {FACULTY_SEVERITIES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Incident date range — inclusive on both ends */}
            <div className="flex items-center gap-1.5 border border-[#e2e8f0] dark:border-[#383838] rounded-[6px] px-2.5 py-1.5 bg-[#f8fafc] dark:bg-[#282828] text-xs text-[#556987] dark:text-[#a1a1aa]">
              <Calendar className="w-3.5 h-3.5 text-[#64748b] dark:text-[#a1a1aa]" />
              <label htmlFor="faculty-from" className="sr-only">
                Incident date from
              </label>
              <input
                id="faculty-from"
                type="date"
                value={filters.from}
                max={filters.to || undefined}
                onChange={(e) => updateFilters({ from: e.target.value })}
                className="bg-transparent text-xs text-[#08215c] dark:text-[#f5f5f5] outline-none"
              />
              <span aria-hidden="true">–</span>
              <label htmlFor="faculty-to" className="sr-only">
                Incident date to
              </label>
              <input
                id="faculty-to"
                type="date"
                value={filters.to}
                min={filters.from || undefined}
                onChange={(e) => updateFilters({ to: e.target.value })}
                className="bg-transparent text-xs text-[#08215c] dark:text-[#f5f5f5] outline-none"
              />
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] text-[#475569] dark:text-[#a1a1aa] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] cursor-pointer"
              >
                <X className="w-3 h-3" />
                Clear ({activeFilterCount})
              </button>
            )}
          </div>
        </div>

        {/* DISCIPLINE CASES TABLE */}
        <SectionCard>
          <SectionHeader
            icon={ShieldAlert}
            title="Discipline Cases"
            badge={
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#a1a1aa] bg-[#f1f5f9] dark:bg-[#262626] px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838]">
                YOUR REPORTS
              </span>
            }
            action={
              <span className="text-xs text-[#64748b] dark:text-[#a1a1aa] font-medium">
                {filteredCases.length} of {myCases.length} shown
              </span>
            }
          />

          {visibleCases.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <caption className="sr-only">Incident reports you have filed</caption>
                <thead>
                  <tr className="border-b border-[#e6edf8] dark:border-[#333333] bg-[#f8fafc] dark:bg-[#202020] text-[10px] font-bold text-[#556987] dark:text-[#a1a1aa] uppercase tracking-wider">
                    <th scope="col" className="py-2.5 px-4">
                      Student &amp; USN
                    </th>
                    <th scope="col" className="py-2.5 px-4">
                      Violation
                    </th>
                    <th scope="col" className="py-2.5 px-4">
                      Department &amp; Semester
                    </th>
                    <th scope="col" className="py-2.5 px-4">
                      Incident Date &amp; Time
                    </th>
                    <th scope="col" className="py-2.5 px-4">
                      Status
                    </th>
                    <th scope="col" className="py-2.5 px-4">
                      Reported By
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
                  {visibleCases.map((c) => {
                    const initials = c.studentName
                      ? c.studentName
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')
                      : 'ST';

                    return (
                      <tr
                        key={c.id}
                        tabIndex={0}
                        onClick={() => setSelectedCaseForDetails(c)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedCaseForDetails(c);
                          }
                        }}
                        className="hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors cursor-pointer group focus:outline-none focus-visible:bg-[#eef4ff] dark:focus-visible:bg-[#282828]"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-[6px] bg-[#0b2568]/10 dark:bg-[#282828] border border-[#0b2568]/20 dark:border-[#383838] flex items-center justify-center text-xs font-bold text-[#08215c] dark:text-[#93c5fd] shrink-0">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-[#08215c] dark:text-[#f5f5f5] truncate block">
                                {c.studentName || 'Student'}
                              </span>
                              <span className="text-[11px] text-[#2563eb] dark:text-[#60a5fa] font-medium block truncate">
                                {c.usn || c.studentId || '—'}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <ViolationBadge
                            label={c.violationClass || c.categoryName || 'Violation'}
                            tone={c.violationTone || (c.severity === 'CRITICAL' ? 'red' : 'blue')}
                            subtext={`${severityLabel(c.severity)} severity`}
                          />
                        </td>

                        <td className="py-3 px-4">
                          <p className="font-bold text-[#08215c] dark:text-[#f5f5f5]">{c.department || '—'}</p>
                          <p className="text-[11px] text-[#64748b] dark:text-[#CDCDCD]">{c.semester || '—'}</p>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-bold text-[#08215c] dark:text-[#f5f5f5]">
                            {c.incidentDate ? formatDate(c.incidentDate) : '—'}
                          </p>
                          <p className="text-[11px] text-[#64748b] dark:text-[#CDCDCD]">
                            {c.incidentTime || 'Time not recorded'}
                          </p>
                        </td>

                        <td className="py-3 px-4">
                          <StatusBadge variant={statusVariant(c)}>{facultyStatusLabel(c.status)}</StatusBadge>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2 text-[#475569] dark:text-[#a1a1aa]">
                            <UserCheck className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd] shrink-0" />
                            <span className="font-medium text-xs text-[#08215c] dark:text-[#f5f5f5] truncate max-w-[140px]">
                              {c.reporterName || user?.fullName || 'Faculty'}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* DISTINCT EMPTY STATES */}
          {visibleCases.length === 0 && (
            <div className="p-10 text-center space-y-3">
              {myCases.length === 0 ? (
                <>
                  <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">
                    You have not filed any incident reports yet
                  </p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto leading-relaxed">
                    Reports you file appear here and stay visible to you and the reviewing staff only. Use
                    <strong className="text-[#08215c] dark:text-[#f5f5f5]"> Report Incident</strong> to record an
                    incident you witnessed.
                  </p>
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => navigate('/faculty/report')}
                      className="px-3.5 py-1.5 text-xs font-bold rounded-[6px] bg-[#f47b32] hover:bg-[#ea6b20] text-white uppercase tracking-wide transition-colors cursor-pointer"
                    >
                      Report Incident
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">
                    No reports match the current filters
                  </p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto leading-relaxed">
                    {activeFilterCount} filter{activeFilterCount === 1 ? ' is' : 's are'} applied. Your {myCases.length}{' '}
                    report{myCases.length === 1 ? '' : 's'} {myCases.length === 1 ? 'is' : 'are'} still stored — this
                    is not an empty record set.
                  </p>
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="px-3.5 py-1.5 text-xs font-bold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#f5f5f5] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] transition-colors cursor-pointer"
                    >
                      Clear all filters
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#edf2f9] dark:border-[#333333] px-5 py-3 bg-[#fafcff] dark:bg-[#202020]">
              <span className="text-xs text-[#556987] dark:text-[#a1a1aa]">
                Showing {(safePage - 1) * PAGE_SIZE + 1} to{' '}
                {Math.min(filteredCases.length, safePage * PAGE_SIZE)} of {filteredCases.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setPage(Math.max(1, safePage - 1))}
                  className="px-2.5 py-1 text-xs font-semibold rounded-[4px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#1e1e1e] text-[#475569] dark:text-[#d4d4d8] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-xs font-medium text-[#08215c] dark:text-[#f5f5f5]">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage(safePage + 1)}
                  className="px-3 py-1 text-xs font-bold rounded-[4px] bg-[#0b2568] dark:bg-[#333333] text-white hover:bg-[#081d52] dark:hover:bg-[#444444] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </SectionCard>

        {/* RECENT ACTIVITY */}
        <SectionCard>
          <SectionHeader
            icon={Clock}
            title="Recent Activity"
            action={
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#087a69] dark:text-[#34d399] bg-[#edfdf7] dark:bg-[#064e3b]/40 px-2 py-0.5 rounded border border-[#bbf7d0] dark:border-[#065f46]">
                YOUR REPORTS
              </span>
            }
          />

          <div className="p-5">
            {events.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#64748b] dark:text-[#a1a1aa] leading-relaxed">
                {myCases.length === 0
                  ? 'No recent activity — there are no reports yet.'
                  : 'No recent activity recorded for these reports.'}
              </p>
            ) : (
              <ol className="space-y-4">
                {events.map((event, idx) => {
                  const tone =
                    event.label === 'Case closed'
                      ? 'bg-[#087a69] text-white'
                      : event.label === 'Decision recorded by committee'
                      ? 'bg-[#08215c] dark:bg-[#333333] text-white'
                      : event.label === 'Student explanation submitted'
                      ? 'bg-[#2563eb] text-white'
                      : 'bg-[#f47b32] text-white';

                  return (
                    <li key={event.key} className="flex items-start gap-4">
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 shadow-xs ${tone}`}
                        >
                          {event.label === 'Incident report filed' ? (
                            <Flame className="w-3.5 h-3.5 fill-white text-white" />
                          ) : event.label === 'Student explanation submitted' ? (
                            <FileText className="w-3.5 h-3.5 text-white" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                          )}
                        </div>
                        {idx < events.length - 1 && (
                          <div className="w-0.5 h-9 bg-[#e2e8f0] dark:bg-[#333333] my-1" />
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const match = myCases.find((c) => c.id === event.caseId);
                          if (match) setSelectedCaseForDetails(match);
                        }}
                        className="flex-1 min-w-0 text-left group cursor-pointer"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors truncate">
                            {event.label} — {event.studentLabel}
                          </span>
                          <span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] shrink-0">
                            {formatDateTime(event.at)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#556987] dark:text-[#CDCDCD] mt-0.5 truncate">
                          Case #{event.caseId} · {event.categoryLabel}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </SectionCard>
      </div>

      {selectedCaseForDetails && (
        <CaseDetailsModal caseData={selectedCaseForDetails} onClose={() => setSelectedCaseForDetails(null)} />
      )}
    </div>
  );
}

function statusVariant(c: Case): 'verified' | 'watchlist' | 'pending' | 'neutral' {
  if (isClosedCase(c)) return c.status === 'RESOLVED' ? 'verified' : 'neutral';
  if (c.status === 'REPORTED' || c.status === 'HOD_REVIEW') return 'watchlist';
  return 'pending';
}