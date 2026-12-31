import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCases, useCounsellingRecords, useParentMeetings } from '../../hooks/useData';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import { SectionCard } from '../../components/institutional/DesignSystem';
import {
  PERIOD_OPTIONS,
  REPORTS,
  ReportData,
  ReportPeriod,
  buildReport,
  buildReportCsv,
  findReport,
  periodRange,
} from '../../lib/reports';
import { datedFilename, downloadCsv } from '../../lib/csv';
import { AlertCircle, CheckCircle2, Download, RotateCcw } from 'lucide-react';

/**
 * The Reports desk.
 *
 * One report is shown at a time so the table can use the full width and the
 * URL identifies exactly what is on screen. Filters live in the report header,
 * not in a chain of modals, and the export always contains the rows displayed.
 */
export default function Reports() {
  const { reportId } = useParams();
  const navigate = useNavigate();

  const { cases, loading: casesLoading, error: casesError, refresh: refreshCases } = useCases();
  const {
    meetings,
    loading: meetingsLoading,
    error: meetingsError,
    refresh: refreshMeetings,
  } = useParentMeetings();
  const {
    records,
    loading: counsellingLoading,
    error: counsellingError,
    refresh: refreshCounselling,
  } = useCounsellingRecords();

  const active = findReport(reportId) ?? (reportId ? undefined : REPORTS[0]);
  const [period, setPeriod] = useState<ReportPeriod>('ALL');
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Feedback belongs to the report that was exported. Switching views must
  // not leave a success message about a different report on screen.
  useEffect(() => {
    setNotice(null);
  }, [active?.id]);

  const data = useMemo<ReportData>(
    () => ({ cases, meetings, counselling: records }),
    [cases, meetings, records]
  );

  const result = useMemo(
    () =>
      active ? buildReport(active.id, data, active.supportsPeriod ? period : 'ALL') : null,
    [active, data, period]
  );

  const loading = casesLoading || meetingsLoading || counsellingLoading;

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!active || !result) {
    return (
      <div className="max-w-3xl space-y-5 pb-12 animate-slide-up">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#08215c] dark:text-[#f1f5f9]">Reports</h1>
          <p className="text-xs text-[#556987] dark:text-[#94a3b8] mt-1 font-medium">
            Institutional reports derived from the disciplinary register.
          </p>
        </div>
        <SectionCard className="p-8 text-center">
          <p className="text-sm font-bold text-[#08215c] dark:text-[#f5f5f5]">That report does not exist</p>
          <p className="text-xs text-[#64748b] dark:text-[#a1a1aa] mt-1.5">
            Choose one of the {REPORTS.length} reports from the list.
          </p>
          <Link
            to="/reports/case-register"
            className="inline-block mt-4 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:underline"
          >
            Open the Case Register
          </Link>
        </SectionCard>
      </div>
    );
  }

  // A report must not silently present zeros when its source records failed.
  const requiredError =
    active.id === 'parent-meetings'
      ? meetingsError
      : active.id === 'counselling-sessions'
        ? counsellingError
        : casesError;

  const retryRequired = () => {
    if (active.id === 'parent-meetings') void refreshMeetings?.();
    else if (active.id === 'counselling-sessions') void refreshCounselling?.();
    else void refreshCases?.();
  };

  const handleExport = () => {
    if (result.rows.length === 0) {
      setNotice({ tone: 'error', text: 'This report has no rows to export.' });
      return;
    }

    const filename = datedFilename(active.id.replace(/-/g, '_'));
    const outcome = downloadCsv(filename, buildReportCsv(result));
    if (!outcome.ok) {
      console.error('Report export failed:', outcome.message);
      setNotice({ tone: 'error', text: 'The report could not be exported. Please try again.' });
      return;
    }
    setNotice({
      tone: 'success',
      text: `Exported ${result.rows.length} row${result.rows.length === 1 ? '' : 's'} to ${filename}.`,
    });
  };

  const periodLabel = periodRange(active.supportsPeriod ? period : 'ALL').label;
  const activePeriod = active.supportsPeriod ? period : 'ALL';

  return (
    <div className="space-y-5 max-w-7xl pb-12 animate-slide-up">
      {/* Page header */}
      <div className="border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-[#08215c] dark:text-[#f1f5f9]">Reports</h1>
        <p className="text-xs text-[#556987] dark:text-[#94a3b8] mt-1 font-medium">
          {REPORTS.length} institutional reports, calculated from the records you are authorized to read.
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Report index — a list, because these are names to scan */}
        <aside className="w-full lg:w-60 shrink-0 lg:sticky lg:top-0">
          <label className="block lg:hidden">
            <span className="block text-[10px] font-bold text-[#475569] dark:text-[#a1a1aa] uppercase tracking-wider mb-1.5">
              Report view
            </span>
            <select
              value={active.id}
              onChange={(event) => navigate(`/reports/${event.target.value}`)}
              className="w-full text-xs font-semibold p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#1e1e1e] text-[#08215c] dark:text-[#f1f5f9] outline-none focus:border-[#2563eb]"
            >
              {REPORTS.map((report) => (
                <option key={report.id} value={report.id}>
                  {report.name}
                </option>
              ))}
            </select>
          </label>

          <nav
            aria-label="Report views"
            className="hidden lg:block bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#333333] rounded-[8px] p-2"
          >
            <p className="px-2.5 pt-1 pb-2 text-[10px] font-bold text-[#64748b] dark:text-[#a1a1aa] uppercase tracking-wider">
              Report view
            </p>
            <ul className="space-y-0.5">
              {REPORTS.map((report) => {
                const isActive = report.id === active.id;
                return (
                  <li key={report.id}>
                    <Link
                      to={`/reports/${report.id}`}
                      aria-current={isActive ? 'page' : undefined}
                      className={`block px-2.5 py-2 rounded-[6px] text-xs transition-colors ${
                        isActive
                          ? 'bg-[#eef4ff] dark:bg-[#2a2a2a] text-[#08215c] dark:text-[#f5f5f5] font-bold'
                          : 'text-[#475569] dark:text-[#a1a1aa] font-medium hover:bg-[#f8fafc] dark:hover:bg-[#262626] hover:text-[#08215c] dark:hover:text-[#f5f5f5]'
                      }`}
                    >
                      {report.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        {/* Active report */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">
                {active.name}
              </h2>
              <p className="text-xs text-[#556987] dark:text-[#94a3b8] mt-1 leading-relaxed max-w-2xl">
                {active.description}
              </p>
            </div>

            <div className="flex items-end gap-2.5 shrink-0 self-start">
              {active.supportsPeriod && (
                <label className="block">
                  <span className="block text-[10px] font-bold text-[#475569] dark:text-[#a1a1aa] uppercase tracking-wider mb-1">
                    Period
                  </span>
                  <select
                    value={period}
                    onChange={(event) => {
                      setPeriod(event.target.value as ReportPeriod);
                      setNotice(null);
                    }}
                    className="text-xs font-semibold p-2 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#1e1e1e] text-[#08215c] dark:text-[#f1f5f9] outline-none focus:border-[#2563eb]"
                  >
                    {PERIOD_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <button
                type="button"
                onClick={handleExport}
                disabled={result.rows.length === 0}
                title={result.rows.length === 0 ? 'This report has no rows to export' : undefined}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#1e1e1e] text-[#08215c] dark:text-[#e5e5e5] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export CSV
              </button>
            </div>
          </div>

          {notice && (
            <div
              role={notice.tone === 'error' ? 'alert' : 'status'}
              className={`px-3 py-2 rounded-[6px] border text-xs flex items-center gap-2 ${
                notice.tone === 'error'
                  ? 'bg-[#fef2f2] dark:bg-[#ef4444]/10 border-[#fecaca] dark:border-[#ef4444]/40 text-[#b91c1c] dark:text-[#f87171]'
                  : 'bg-[#edfdf7] dark:bg-[#064e3b]/30 border-[#bbf7d0] dark:border-[#065f46] text-[#087a69] dark:text-[#34d399]'
              }`}
            >
              {notice.tone === 'error' ? (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{notice.text}</span>
            </div>
          )}

          {requiredError ? (
            <SectionCard className="p-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-[#b91c1c] dark:text-[#f87171] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#b91c1c] dark:text-[#fca5a5]">
                    This report could not be loaded
                  </p>
                  <p className="text-xs text-[#7f1d1d] dark:text-[#fecaca] mt-1 leading-relaxed">
                    The records behind it are unavailable. No figures are shown rather than reporting zeros.
                  </p>
                  <button
                    type="button"
                    onClick={retryRequired}
                    className="inline-flex items-center gap-1.5 mt-3 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:underline"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Retry
                  </button>
                </div>
              </div>
            </SectionCard>
          ) : (
            <>
              {/* Summary: definitions, not decorative statistics. Hidden when
                  there is nothing to summarise, so an empty report is a clear
                  statement rather than a row of zeros. */}
              {result.rows.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4 border-y border-[#e6edf8] dark:border-[#333333] py-3.5">
                  {result.summary.map((item) => (
                    <div key={item.label} className="min-w-0">
                      <p className="text-[10px] font-bold text-[#64748b] dark:text-[#a1a1aa] uppercase tracking-wider">
                        {item.label}
                      </p>
                      <p className="text-lg font-bold text-[#08215c] dark:text-[#f5f5f5] tabular-nums mt-0.5 truncate">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <SectionCard>
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#e6edf8] dark:border-[#333333] bg-[#f8fafc] dark:bg-[#202020]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#556987] dark:text-[#a1a1aa]">
                    {result.rows.length} row{result.rows.length === 1 ? '' : 's'}
                  </p>
                  <p className="text-[10px] font-medium text-[#64748b] dark:text-[#a1a1aa] truncate">
                    {active.dateBasis}
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <caption className="sr-only">{active.name}</caption>
                    <thead>
                      <tr className="border-b border-[#e6edf8] dark:border-[#333333] bg-[#f8fafc] dark:bg-[#202020] text-[10px] font-bold text-[#556987] dark:text-[#a1a1aa] uppercase tracking-wider">
                        {result.columns.map((column) => (
                          <th
                            key={column.key}
                            scope="col"
                            className={`py-2.5 px-4 whitespace-nowrap ${
                              column.align === 'right' ? 'text-right' : ''
                            }`}
                          >
                            {column.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
                      {result.rows.map((row, rowIndex) => (
                        <tr
                          key={`${active.id}-${rowIndex}`}
                          className="hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors"
                        >
                          {result.columns.map((column) => {
                            const value = row[column.key] ?? '—';
                            return (
                              <td
                                key={column.key}
                                className={`py-2.5 px-4 align-top ${
                                  column.align === 'right'
                                    ? 'text-right tabular-nums font-semibold'
                                    : 'text-[#08215c] dark:text-[#f5f5f5]'
                                }`}
                              >
                                {column.truncate ? (
                                  <span className="block max-w-[240px] truncate" title={String(value)}>
                                    {value}
                                  </span>
                                ) : (
                                  value
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {result.rows.length === 0 && (
                    <div className="p-10 text-center">
                      <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">
                        {result.emptyTitle}
                      </p>
                      <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto mt-1 leading-relaxed">
                        {result.emptyBody}
                      </p>
                    </div>
                  )}
                </div>
              </SectionCard>

              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] leading-relaxed">
                {active.dateBasis}
                {active.supportsPeriod ? ` · ${periodLabel}` : ''}. Source records: {data.cases.length} case
                {data.cases.length === 1 ? '' : 's'}, {data.meetings.length} parent meeting
                {data.meetings.length === 1 ? '' : 's'}, {data.counselling.length} counselling session
                {data.counselling.length === 1 ? '' : 's'}.
                {active.supportsPeriod && activePeriod !== 'ALL'
                  ? ' Records without a usable date are excluded while a period is applied.'
                  : ''}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
