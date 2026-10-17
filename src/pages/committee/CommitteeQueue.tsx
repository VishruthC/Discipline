import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCases } from '../../hooks/useData';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  ViolationBadge,
} from '../../components/institutional/DesignSystem';
import { Search, Filter, ShieldAlert, UserCheck, ArrowRight, ArrowLeft } from 'lucide-react';
import { CaseStatus, SeverityLevel } from '../../types';

export default function CommitteeQueue() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cases, loading } = useCases();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // This page serves the committee queue, the HOD case list and the admin case list.
  // Keep navigation inside the correct role section.
  const isAdminView = user?.role === 'ADMIN';
  const isHodView = user?.role === 'HOD';
  const caseReviewBase = isAdminView ? '/admin/cases' : isHodView ? '/hod/review' : '/committee/queue';
  const dashboardPath = isAdminView ? '/admin/dashboard' : isHodView ? '/hod/dashboard' : '/committee/dashboard';

  if (loading) {
    return <DashboardSkeleton />;
  }

  const filteredCases = cases.filter((c) => {
    const matchesSearch =
      !searchTerm.trim() ||
      c.studentName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.reporterName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.categoryName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.usn?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'PENDING' && (c.status === 'STUDENT_RESPONSE_SUBMITTED' || c.status === 'COMMITTEE_REVIEW')) ||
      (statusFilter === 'AWAITING' && (c.status === 'REPORTED' || c.status === 'AWAITING_STUDENT_RESPONSE')) ||
      (statusFilter === 'RESOLVED' && c.status === 'RESOLVED');

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: CaseStatus) => {
    switch (status) {
      case 'REPORTED':
      case 'AWAITING_STUDENT_RESPONSE':
        return <StatusBadge variant="watchlist">AWAITING STUDENT</StatusBadge>;
      case 'HOD_REVIEW':
        return <StatusBadge variant="pending">HOD REVIEW</StatusBadge>;
      case 'STUDENT_RESPONSE_SUBMITTED':
      case 'COMMITTEE_REVIEW':
        return <StatusBadge variant="urgent">READY FOR REVIEW</StatusBadge>;
      case 'RESOLVED':
        return <StatusBadge variant="verified">RESOLVED</StatusBadge>;
      default:
        return <StatusBadge variant="neutral">{status.replace(/_/g, ' ')}</StatusBadge>;
    }
  };

  return (
    <div className="space-y-5 max-w-6xl animate-slide-up">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
        <div>
          <button
            type="button"
            onClick={() => navigate(dashboardPath)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </button>
          <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f1f5f9] tracking-tight">
            Cases & Hearings List
          </h1>
          <p className="text-xs text-[#556987] dark:text-[#94a3b8] mt-0.5">
            Review reported incidents, hear student explanations, and assign decisions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#282828] px-2.5 py-1 rounded-[6px] border border-[#d6e3f8] dark:border-[#383838]">
            {filteredCases.length} Cases
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#282828] border border-[#dbe3ef] dark:border-[#333333] rounded-[8px] p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-[#64748b] dark:text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by student, USN, case ID, or teacher..."
            className="w-full text-xs pl-8 pr-3 py-1.5 bg-[#f8fafc] dark:bg-[#282828] hover:bg-[#f0f4fd] dark:hover:bg-[#333333] focus:bg-white dark:focus:bg-[#282828] border border-[#e2e8f0] dark:border-[#333333] focus:border-[#2563eb] rounded-[6px] outline-none text-[#08215c] dark:text-[#f1f5f9]"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 border border-[#e2e8f0] dark:border-[#333333] rounded-[6px] px-2.5 py-1.5 bg-[#f8fafc] dark:bg-[#282828] text-xs">
            <Filter className="w-3.5 h-3.5 text-[#64748b] dark:text-[#94a3b8]" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent text-xs text-[#08215c] dark:text-[#f1f5f9] font-semibold outline-none cursor-pointer"
            >
              <option value="ALL" className="dark:bg-[#282828]">All Statuses</option>
              <option value="PENDING" className="dark:bg-[#282828]">Ready for Review</option>
              <option value="AWAITING" className="dark:bg-[#282828]">Awaiting Student</option>
              <option value="RESOLVED" className="dark:bg-[#282828]">Resolved</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table Docket Card */}
      <SectionCard>
        <SectionHeader
          icon={ShieldAlert}
          title="All Cases"
          badge={
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#cbd5e1] bg-[#f1f5f9] dark:bg-[#282828] px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#444444]">
              ACTIVE LIST
            </span>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#e6edf8] dark:border-[#333333] bg-[#f8fafc] dark:bg-[#282828] text-[10px] font-bold text-[#556987] dark:text-[#94a3b8] uppercase tracking-wider">
                <th className="py-2.5 px-4">Case / Student</th>
                <th className="py-2.5 px-4">Violation</th>
                <th className="py-2.5 px-4">Department</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
              {filteredCases.map((c) => {
                const initials = c.studentName
                  ? c.studentName.split(' ').map((n) => n[0]).slice(0, 2).join('')
                  : 'ST';

                return (
                  <tr
                    key={c.id}
                    onClick={() => navigate(`${caseReviewBase}/${encodeURIComponent(c.id)}`)}
                    className="hover:bg-[#f8fafc] dark:hover:bg-[#282828] transition-colors cursor-pointer group"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-[6px] bg-[#0b2568]/10 dark:bg-[#3b82f6]/20 border border-[#0b2568]/20 dark:border-[#3b82f6]/30 flex items-center justify-center text-xs font-bold text-[#08215c] dark:text-[#93c5fd] shrink-0 group-hover:bg-[#0b2568] dark:group-hover:bg-[#2563eb] group-hover:text-white transition-colors">
                          {initials}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#08215c] dark:text-[#f1f5f9] group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors">
                              {c.studentName}
                            </span>
                            {c.repeatViolator && (
                              <span className="w-2 h-2 rounded-full bg-[#dc2626]" title="Repeat Violator" />
                            )}
                          </div>
                          <span className="text-[11px] text-[#2563eb] dark:text-[#60a5fa] font-medium block">
                            #{c.id} • {c.usn || c.studentId}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <ViolationBadge
                        label={c.violationClass || c.categoryName}
                        tone={c.violationTone || (c.severity === 'CRITICAL' ? 'red' : 'blue')}
                        subtext={c.locationDetail || c.location}
                      />
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-bold text-[#08215c] dark:text-[#f1f5f9] block">{c.department || 'General'}</span>
                      <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">{c.semester || '—'}</span>
                    </td>

                    <td className="py-3 px-4">{getStatusBadge(c.status)}</td>

                    <td className="py-3 px-4 text-right">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0b2568] dark:text-[#93c5fd] group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa]">
                        <span>Review</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredCases.length === 0 && (
            <div className="p-8 text-center text-xs text-[#64748b] dark:text-[#94a3b8]">
              No dockets matching the search query or status filter.
            </div>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
