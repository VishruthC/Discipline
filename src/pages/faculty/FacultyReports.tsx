import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Badge } from '../../components/ui/badge';
import { Input } from '../../components/ui/input';
import { useFacultyCases } from '../../hooks/useFacultyCases';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import { AlertTriangle, CheckCircle2, FileText, Search, X } from 'lucide-react';
import { CaseStatus } from '../../types';
import {
  distinctCases,
  facultyStatusLabel,
  formatDate,
  isPendingStatus,
  sortByMostRecent,
} from '../../lib/facultyCases';
import { isPermissionError } from '../../lib/errorMessages';

/** Status wording shared with the rest of the faculty screens. */
const getStatusBadge = (status: CaseStatus) => {
  if (status === 'RESOLVED') return <Badge variant="success">Closed — decision recorded</Badge>;
  if (status === 'REJECTED') return <Badge variant="outline">Closed — not taken forward</Badge>;
  if (status === 'WITHDRAWN') return <Badge variant="outline">Withdrawn</Badge>;
  if (status === 'REPORTED' || status === 'HOD_REVIEW') return <Badge variant="secondary">Awaiting HOD review</Badge>;
  if (status === 'AWAITING_STUDENT_RESPONSE') return <Badge variant="warning">Awaiting student</Badge>;
  return <Badge variant="info">{facultyStatusLabel(status)}</Badge>;
};

/**
 * Faculty — My Reports.
 *
 * Reads the signed-in member's own reports only (Firestore rules enforce this;
 * see firestore.rules). Loading, failure and "you have no reports" are three
 * different states, and a report shown here is an allegation filed — never a
 * finding of misconduct.
 */
export default function FacultyReports() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { cases, loading, error, refresh } = useFacultyCases();
  const [searchTerm, setSearchTerm] = useState('');
  // Set by the report form only after the database confirmed the write.
  const [searchParams, setSearchParams] = useSearchParams();
  const filedId = searchParams.get('filed');

  const dismissFiledNotice = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('filed');
    setSearchParams(next, { replace: true });
  };

  // For a faculty member the read is already restricted to their own reports;
  // this check keeps the same guarantee for any other role that can open this
  // page (HOD), so no one ever sees another member's filings here.
  const ownReports = useMemo(
    () => cases.filter((c) => c.reportedBy === user?.id),
    [cases, user?.id]
  );

  const reports = useMemo(() => sortByMostRecent(distinctCases(ownReports)), [ownReports]);

  const filteredReports = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return reports;
    return reports.filter((c) =>
      [c.id, c.studentName, c.usn, c.studentId, c.categoryName, c.violationClass]
        .filter((v): v is string => Boolean(v))
        .some((v) => v.toLowerCase().includes(term))
    );
  }, [reports, searchTerm]);

  const pendingCount = reports.filter((c) => isPendingStatus(c.status)).length;

  if (loading) return <DashboardSkeleton />;

  // A failed read must never look like an empty list.
  if (error) {
    return (
      <div className="space-y-6 max-w-6xl animate-slide-up">
        <Header pendingCount={0} total={0} />
        <div
          role="alert"
          className="p-5 rounded-[8px] bg-[#feeef0] dark:bg-[#3b1219]/40 border border-[#fecdd3] dark:border-[#7f1d1d]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#dc2626] dark:text-[#f87171] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-[#7f1d1d] dark:text-[#fecaca]">Your reports could not be loaded</h2>
              <p className="text-xs text-[#7f1d1d] dark:text-[#fecaca] leading-relaxed">
                {isPermissionError(error)
                  ? 'Your account is not currently able to read the case register. Nothing has been lost — an administrator needs to check your access before these screens will work.'
                  : 'We could not reach the case register just now. This is not an empty result — nothing is being reported as zero. Check your connection and try again.'}
              </p>
              <button
                type="button"
                onClick={() => void refresh?.()}
                className="mt-2 px-3 py-1.5 text-xs font-bold rounded-[6px] bg-[#b91c1c] dark:bg-[#7f1d1d] text-white hover:bg-[#991b1b] transition-colors cursor-pointer"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl animate-slide-up">
      <Header pendingCount={pendingCount} total={reports.length} />

      {filedId && (
        <div
          role="status"
          className="p-3 rounded-[6px] bg-[#edfdf7] dark:bg-[#064e3b]/30 border border-[#bbf7d0] dark:border-[#065f46] flex items-start justify-between gap-3 text-xs"
        >
          <p className="text-[#065f46] dark:text-[#34d399] font-semibold">
            Case #{filedId} was filed and saved. It is now with the Head of Department for review.
          </p>
          <button
            type="button"
            onClick={dismissFiledNotice}
            aria-label="Dismiss confirmation"
            className="shrink-0 text-[#065f46] dark:text-[#34d399] hover:underline cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500 dark:text-[#a1a1aa]" />
          <Input
            type="search"
            aria-label="Search your reports"
            placeholder="Search by case ID, student, USN or violation…"
            className="pl-9 w-full"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        {searchTerm.trim() && (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#475569] dark:text-[#a1a1aa] hover:underline cursor-pointer"
          >
            <X className="w-3 h-3" />
            Clear search
          </button>
        )}
      </div>

      {filteredReports.length === 0 ? (
        reports.length === 0 ? (
          <div className="border border-dashed border-gray-200 dark:border-[#383838] rounded-lg p-12 text-center space-y-3">
            <FileText className="w-8 h-8 text-gray-400 dark:text-[#71717a] mx-auto" />
            <p className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5]">You have not filed any reports yet</p>
            <p className="text-sm text-gray-500 dark:text-[#a1a1aa] max-w-md mx-auto">
              Every incident you report is listed here so you can follow it through HOD review, the student's response
              and the Discipline Committee's decision.
            </p>
            <button
              type="button"
              onClick={() => navigate('/faculty/report')}
              className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-[6px] bg-[#f47b32] hover:bg-[#ea6b20] text-white uppercase tracking-wide transition-colors cursor-pointer"
            >
              Report an Incident
            </button>
          </div>
        ) : (
          <div className="border border-dashed border-gray-200 dark:border-[#383838] rounded-lg p-12 text-center">
            <p className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5]">No reports match “{searchTerm}”</p>
            <p className="text-sm text-gray-500 dark:text-[#a1a1aa] mt-1">
              Your {reports.length} report{reports.length === 1 ? ' is' : 's are'} still stored — only the search result
              is empty.
            </p>
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="mt-3 text-xs font-bold text-[#2563eb] dark:text-[#60a5fa] hover:underline cursor-pointer"
            >
              Clear search
            </button>
          </div>
        )
      ) : (
        <div className="border border-gray-200 dark:border-[#333333] rounded-lg bg-white dark:bg-[#1e1e1e] overflow-hidden">
          {/* Mobile */}
          <ul className="md:hidden flex flex-col divide-y divide-gray-100 dark:divide-[#333333]">
            {filteredReports.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/faculty/reports/${encodeURIComponent(c.id)}`)}
                  className="w-full text-left p-4 flex flex-col gap-3 hover:bg-gray-50 dark:hover:bg-[#262626] transition-colors cursor-pointer"
                >
                  <div className="flex justify-between items-start gap-3">
                    <div className="min-w-0">
                      <h4 className="font-medium text-sm text-gray-900 dark:text-[#f5f5f5] truncate">
                        {c.studentName || 'Student'}
                      </h4>
                      <p className="text-xs text-gray-500 dark:text-[#a1a1aa] mt-0.5 truncate">
                        {c.violationClass || c.categoryName}
                      </p>
                    </div>
                    {getStatusBadge(c.status)}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-[#a1a1aa]">
                    {c.usn || c.studentId || '—'} · Incident {formatDate(c.incidentDate)} · Filed{' '}
                    {formatDate(c.createdAt)}
                  </p>
                </button>
              </li>
            ))}
          </ul>

          {/* Desktop */}
          <div className="hidden md:block">
            <Table>
              <caption className="sr-only">Incident reports filed by you</caption>
              <TableHeader>
                <TableRow className="bg-gray-50 dark:bg-[#262626] hover:bg-gray-50 dark:hover:bg-[#262626] border-b-gray-200 dark:border-b-[#333333]">
                  <TableHead className="font-medium text-gray-900 dark:text-[#f5f5f5] w-28">Case ID</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f5f5f5]">Student</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f5f5f5]">Violation</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f5f5f5]">Incident Date</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f5f5f5]">Filed On</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f5f5f5]">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReports.map((c) => (
                  <TableRow
                    key={c.id}
                    tabIndex={0}
                    className="cursor-pointer hover:bg-gray-50 dark:hover:bg-[#262626] focus:outline-none focus-visible:bg-gray-100 dark:focus-visible:bg-[#282828]"
                    onClick={() => navigate(`/faculty/reports/${encodeURIComponent(c.id)}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') navigate(`/faculty/reports/${encodeURIComponent(c.id)}`);
                    }}
                  >
                    <TableCell className="text-gray-500 dark:text-[#a1a1aa] text-xs font-mono">{c.id}</TableCell>
                    <TableCell className="font-medium text-gray-900 dark:text-[#f5f5f5]">
                      <span className="block truncate">{c.studentName || 'Student'}</span>
                      <span className="block text-xs font-normal text-gray-500 dark:text-[#a1a1aa]">
                        {c.usn || c.studentId || '—'}
                      </span>
                    </TableCell>
                    <TableCell>{c.violationClass || c.categoryName}</TableCell>
                    <TableCell className="text-gray-500 dark:text-[#a1a1aa]">{formatDate(c.incidentDate)}</TableCell>
                    <TableCell className="text-gray-500 dark:text-[#a1a1aa]">{formatDate(c.createdAt)}</TableCell>
                    <TableCell>{getStatusBadge(c.status)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="px-4 py-2.5 border-t border-gray-100 dark:border-[#333333] text-[11px] text-gray-500 dark:text-[#a1a1aa]">
            Showing {filteredReports.length} of {reports.length} report{reports.length === 1 ? '' : 's'} filed by{' '}
            {user?.fullName || 'you'}.
          </div>
        </div>
      )}
    </div>
  );
}

function Header({ pendingCount, total }: { pendingCount: number; total: number }) {
  return (
    <div className="border-b border-gray-200 dark:border-[#333333] pb-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-[#f5f5f5]">My Reports</h1>
        <p className="text-sm text-gray-500 dark:text-[#a1a1aa] mt-1">
          Incidents you have reported. A report records what you observed — it is not a finding of guilt.
        </p>
      </div>
      {total > 0 && (
        <p className="text-xs text-gray-500 dark:text-[#a1a1aa] flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#f47b32]" />
          {total} filed · {pendingCount} still pending
        </p>
      )}
    </div>
  );
}