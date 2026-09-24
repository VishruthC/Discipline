import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCases } from '../../hooks/useData';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { DashboardSkeleton } from './DashboardSkeleton';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
  ViolationBadge,
  StatMetricCard,
  AlertBanner,
  MetadataItem,
  EvidenceCard,
} from './DesignSystem';
import {
  Info,
  Scale,
  AlertTriangle,
  CheckCircle2,
  FileDown,
  Search,
  Filter,
  Calendar,
  Clock,
  Flame,
  Plus,
  ArrowRight,
  ShieldAlert,
  UserCheck,
  RotateCcw,
  FileText,
  X,
  ExternalLink,
  MapPin,
  User,
  GraduationCap,
  Building,
  ShieldCheck
} from 'lucide-react';
import { Case } from '../../types';

export const InstitutionalOverview: React.FC = () => {
  const { cases, loading, refresh } = useCases();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [selectedDept, setSelectedDept] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [summonsDismissed, setSummonsDismissed] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [isSeeding, setIsSeeding] = useState<boolean>(false);
  const [showDismissConfirmModal, setShowDismissConfirmModal] = useState<boolean>(false);
  const [selectedCaseForDetails, setSelectedCaseForDetails] = useState<Case | null>(null);
  const [previewEvidenceItem, setPreviewEvidenceItem] = useState<{ url: string; name: string } | null>(null);

  // Close modals on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewEvidenceItem) {
          setPreviewEvidenceItem(null);
        } else if (selectedCaseForDetails) {
          setSelectedCaseForDetails(null);
        } else if (showDismissConfirmModal) {
          setShowDismissConfirmModal(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewEvidenceItem, selectedCaseForDetails, showDismissConfirmModal]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  // Dynamic Academic Year and Session info
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed
  const isAutumn = currentMonth >= 6 && currentMonth <= 11;
  const academicYearLabel = isAutumn
    ? `ACADEMIC YR ${currentYear}-${(currentYear + 1).toString().slice(-2)}`
    : `ACADEMIC YR ${currentYear - 1}-${currentYear.toString().slice(-2)}`;
  const currentTermLabel = isAutumn ? 'TERM-1' : 'TERM-2';
  const termDateRange = `${new Date(currentYear, currentMonth, 1).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - ${now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;

  // Find a prominent active urgent case for the Urgent Case banner
  const summonsCase = cases.find(
    (c) => (c.severity === 'CRITICAL' || c.severity === 'MAJOR') && c.status !== 'RESOLVED' && c.status !== 'REJECTED'
  );

  // Filtering cases
  const filteredCases = cases.filter((c) => {
    const matchesDept =
      selectedDept === 'ALL' ||
      (c.department && c.department.toUpperCase() === selectedDept.toUpperCase());

    const matchesSeverity =
      severityFilter === 'ALL' || c.severity === severityFilter;

    const matchesSearch =
      !searchQuery.trim() ||
      c.studentName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.usn?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.reporterName?.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesDept && matchesSeverity && matchesSearch;
  });

  const handleOpenCase = (c: Case) => {
    setSelectedCaseForDetails(c);
  };

  const handleNavigateToFullReview = (c: Case) => {
    const encodedId = encodeURIComponent(c.id);
    if (user?.role === 'STUDENT') {
      navigate(`/student/cases/${encodedId}`);
    } else if (user?.role === 'FACULTY') {
      navigate(`/faculty/reports/${encodedId}`);
    } else {
      navigate(`/committee/queue/${encodedId}`);
    }
  };

  const handleSeedSampleData = async () => {
    setIsSeeding(true);
    await api.seedDatabase();
    if (refresh) {
      await refresh();
    }
    setIsSeeding(false);
  };

  // Real dynamic statistics from database records
  const activeIncidentsCount = cases.filter(
    (c) => c.status !== 'RESOLVED' && c.status !== 'REJECTED' && c.status !== 'WITHDRAWN'
  ).length;

  const pendingHearingsCount = cases.filter(
    (c) =>
      c.status === 'COMMITTEE_REVIEW' ||
      c.status === 'STUDENT_RESPONSE_SUBMITTED' ||
      c.status === 'AWAITING_STUDENT_RESPONSE' ||
      c.status === 'REPORTED'
  ).length;

  const studentIncidentMap = new Map<string, number>();
  cases.forEach((c) => {
    const key = c.usn || c.studentName || c.studentId;
    if (key) {
      studentIncidentMap.set(key, (studentIncidentMap.get(key) || 0) + 1);
    }
  });
  const repeatViolatorsCount = Array.from(studentIncidentMap.values()).filter(
    (count) => count >= 2
  ).length;

  const todayIncidentsCount = cases.filter((c) => {
    if (!c.createdAt) return false;
    const d = new Date(c.createdAt);
    return d.toDateString() === now.toDateString();
  }).length;

  return (
    <div className="space-y-5">
      {/* 1. URGENT CASE BANNER */}
      {!summonsDismissed && summonsCase && (
        <div className="animate-slide-up">
          <AlertBanner
            categoryTag="URGENT CASE"
            refCode={summonsCase.id}
            title={`Urgent Case: ${summonsCase.categoryName || 'Examination Malpractice'}`}
            description={summonsCase.description || "Hearing scheduled for today. The student and reporting teacher should attend."}
            secondaryActionLabel="Dismiss"
            onSecondaryAction={() => setShowDismissConfirmModal(true)}
            primaryActionLabel="View Case Details"
            onPrimaryAction={() => handleOpenCase(summonsCase)}
          />
        </div>
      )}

      {/* Dismissed Banner Restore Bar */}
      {summonsDismissed && summonsCase && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 px-4 py-2.5 bg-slate-100 dark:bg-[#1f1f1f] border border-[#cbd5e1] dark:border-[#333333] rounded-[8px] text-xs text-[#475569] dark:text-[#94a3b8] animate-slide-up">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span>
              Urgent case alert for <strong className="text-[#08215c] dark:text-[#f1f5f9]">#{summonsCase.id}</strong> is dismissed for this session.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSummonsDismissed(false)}
            className="font-bold text-[#2563eb] dark:text-[#60a5fa] hover:underline cursor-pointer text-xs shrink-0"
          >
            Restore Alert Banner
          </button>
        </div>
      )}

      {/* 2. STAT METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-slide-up-delay-1">
        {/* Metric 1: Active Cases */}
        <StatMetricCard
          label="OPEN CASES"
          value={activeIncidentsCount.toString().padStart(2, '0')}
          badge={
            todayIncidentsCount > 0 ? (
              <span className="text-xs font-bold text-[#f47b32] flex items-center">
                ↑ +{todayIncidentsCount} new today
              </span>
            ) : (
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                Up to date
              </span>
            )
          }
          subtitle="Cases currently in progress"
          subBadge="IN PROGRESS"
          icon={Info}
          iconBg="bg-[#eef4ff] dark:bg-[#162648]"
          iconColor="text-[#08215c] dark:text-[#93c5fd]"
        />

        {/* Metric 2: Pending Reviews */}
        <StatMetricCard
          label="NEEDS REVIEW"
          value={pendingHearingsCount.toString().padStart(2, '0')}
          badge={
            pendingHearingsCount > 0 ? (
              <StatusBadge variant="watchlist">
                ACTION NEEDED
              </StatusBadge>
            ) : (
              <StatusBadge variant="verified">
                ALL CLEAR
              </StatusBadge>
            )
          }
          subtitle={
            pendingHearingsCount > 0
              ? `${pendingHearingsCount} case${pendingHearingsCount === 1 ? '' : 's'} waiting for review`
              : 'No cases waiting'
          }
          subBadge="COMMITTEE"
          icon={Scale}
          iconBg="bg-[#fff1e7] dark:bg-[#fff1e7]/10"
          iconColor="text-[#f47b32]"
        />

        {/* Metric 3: Repeat Cases */}
        <StatMetricCard
          label="REPEAT CASES"
          value={repeatViolatorsCount.toString().padStart(2, '0')}
          badge={
            repeatViolatorsCount > 0 ? (
              <StatusBadge variant="urgent">
                ATTENTION NEEDED
              </StatusBadge>
            ) : (
              <StatusBadge variant="verified">
                NONE
              </StatusBadge>
            )
          }
          subtitle="Students with 2 or more reports"
          subBadge="FOLLOW UP"
          icon={AlertTriangle}
          iconBg="bg-[#feeef0] dark:bg-[#feeef0]/10"
          iconColor="text-[#dc2626] dark:text-[#f87171]"
        />
      </div>

      {/* 3. MAIN CONTENT CONTAINER */}
      <div className="space-y-4 animate-slide-up-delay-2">
        {/* Department Filter Pills, Export Button & Report Incident Button */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          {/* Dept Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#333333] rounded-[8px] overflow-x-auto w-full sm:w-auto">
            {[
              { id: 'ALL', label: 'All Depts' },
              { id: 'BCA', label: 'BCA' },
              { id: 'BBA', label: 'BBA' },
              { id: 'BCOM', label: 'BCom' },
            ].map((dept) => (
              <button
                key={dept.id}
                type="button"
                onClick={() => {
                  setSelectedDept(dept.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-bold rounded-[6px] transition-colors whitespace-nowrap cursor-pointer ${
                  selectedDept === dept.id
                    ? 'bg-[#0b2568] dark:bg-[#333333] text-white shadow-xs'
                    : 'text-[#475569] dark:text-[#a1a1aa] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] hover:text-[#08215c] dark:hover:text-[#f5f5f5]'
                }`}
              >
                {dept.label}
              </button>
            ))}
          </div>

          {/* Action Buttons: Export & Report New Incident */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => {
                const csvData = cases
                  .map(
                    (c) =>
                      `"${c.id}","${c.studentName}","${c.usn}","${c.department}","${c.categoryName}","${c.status}"`
                  )
                  .join('\n');
                const blob = new Blob(
                  [`CaseID,Student,USN,Department,Category,Status\n${csvData}`],
                  { type: 'text/csv' }
                );
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `cases_export_${new Date().toISOString().slice(0, 10)}.csv`;
                a.click();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#333333] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] text-[#08215c] dark:text-[#f5f5f5] text-xs font-semibold shadow-xs transition-colors shrink-0 cursor-pointer"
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

        {/* Subfilter Bar: Search + Severity Filter + Term indicator */}
        <div className="bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#333333] rounded-[8px] p-2.5 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#64748b] dark:text-[#a1a1aa] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by case ID, student name, teacher, or USN..."
              className="w-full text-xs pl-8 pr-3 py-1.5 bg-[#f8fafc] dark:bg-[#282828] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] focus:bg-white dark:focus:bg-[#282828] border border-[#e2e8f0] dark:border-[#383838] focus:border-[#2563eb] dark:focus:border-[#3b82f6] rounded-[6px] outline-none text-[#08215c] dark:text-[#f5f5f5] placeholder:text-[#64748b] dark:placeholder:text-[#71717a]"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 border border-[#e2e8f0] dark:border-[#383838] rounded-[6px] px-2.5 py-1.5 bg-[#f8fafc] dark:bg-[#282828] text-xs">
              <Filter className="w-3.5 h-3.5 text-[#64748b] dark:text-[#a1a1aa]" />
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="bg-transparent text-xs text-[#08215c] dark:text-[#f5f5f5] font-semibold outline-none cursor-pointer"
              >
                <option value="ALL">All Severity Levels</option>
                <option value="CRITICAL">Critical</option>
                <option value="MAJOR">Major</option>
                <option value="MODERATE">Moderate</option>
                <option value="MINOR">Minor</option>
              </select>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 border border-[#e2e8f0] dark:border-[#383838] rounded-[6px] px-2.5 py-1.5 bg-[#f8fafc] dark:bg-[#282828] text-xs text-[#556987] dark:text-[#a1a1aa]">
              <Calendar className="w-3.5 h-3.5 text-[#64748b] dark:text-[#a1a1aa]" />
              <span>{termDateRange}</span>
              <span className="font-bold text-[#08215c] dark:text-[#93c5fd] text-[10px] bg-[#eef4ff] dark:bg-[#282828] px-1 py-0.2 rounded border border-[#d6e3f8] dark:border-[#383838]">
                {currentTermLabel}
              </span>
            </div>
          </div>
        </div>

        {/* MAIN CARD: DISCIPLINE CASES TABLE */}
        <SectionCard>
          <SectionHeader
            icon={ShieldAlert}
            title="Discipline Cases"
            badge={
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#a1a1aa] bg-[#f1f5f9] dark:bg-[#262626] px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838]">
                {academicYearLabel}
              </span>
            }
            action={
              <div className="flex items-center gap-3">
                <span className="text-xs text-[#64748b] dark:text-[#a1a1aa] font-medium">
                  {filteredCases.length} Cases
                </span>
                {cases.length === 0 && (
                  <button
                    type="button"
                    disabled={isSeeding}
                    onClick={handleSeedSampleData}
                    className="px-2.5 py-1 text-[11px] font-bold rounded-[4px] bg-[#0b2568] dark:bg-[#333333] text-white hover:bg-[#081d52] dark:hover:bg-[#444444] transition-colors flex items-center gap-1"
                  >
                    <RotateCcw className={`w-3 h-3 ${isSeeding ? 'animate-spin' : ''}`} />
                    <span>Add Sample Cases</span>
                  </button>
                )}
              </div>
            }
          />

          {/* Incident Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#e6edf8] dark:border-[#333333] bg-[#f8fafc] dark:bg-[#202020] text-[10px] font-bold text-[#556987] dark:text-[#a1a1aa] uppercase tracking-wider">
                  <th className="py-2.5 px-4">Student & USN</th>
                  <th className="py-2.5 px-4">Violation</th>
                  <th className="py-2.5 px-4">Department & Semester</th>
                  <th className="py-2.5 px-4">Date & Time</th>
                  <th className="py-2.5 px-4">Reported By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
                {filteredCases.slice((page - 1) * 4, page * 4).map((c) => {
                  const studentInitials = c.studentName
                    ? c.studentName.split(' ').map((n) => n[0]).slice(0, 2).join('')
                    : 'ST';

                  return (
                    <tr
                      key={c.id}
                      onClick={() => handleOpenCase(c)}
                      className="hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors cursor-pointer group"
                    >
                      {/* 1. Student / USN */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-[6px] bg-[#0b2568]/10 dark:bg-[#282828] border border-[#0b2568]/20 dark:border-[#383838] flex items-center justify-center text-xs font-bold text-[#08215c] dark:text-[#93c5fd] shrink-0 group-hover:bg-[#0b2568] group-hover:text-white transition-colors">
                            {studentInitials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-[#08215c] dark:text-[#f5f5f5] group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors truncate">
                                {c.studentName}
                              </span>
                              {c.repeatViolator && (
                                <span
                                  title="Repeat case"
                                  className="w-2 h-2 rounded-full bg-[#dc2626] shrink-0"
                                />
                              )}
                            </div>
                            <span className="text-[11px] text-[#2563eb] dark:text-[#60a5fa] font-medium block truncate">
                              {c.usn || c.studentId}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 2. Violation */}
                      <td className="py-3 px-4">
                        <ViolationBadge
                          label={c.violationClass || c.categoryName}
                          tone={c.violationTone || (c.severity === 'CRITICAL' ? 'red' : 'blue')}
                          subtext={c.locationDetail || c.location}
                        />
                      </td>

                      {/* 3. Dept / Sem */}
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#08215c] dark:text-[#f5f5f5]">{c.department || 'General'}</p>
                        <p className="text-[11px] text-[#64748b] dark:text-[#CDCDCD]">{c.semester || 'Semester'}</p>
                      </td>

                      {/* 4. Date & Time */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-bold text-[#08215c] dark:text-[#f5f5f5]">
                          {new Date(c.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </p>
                        <p className="text-[11px] text-[#64748b] dark:text-[#CDCDCD]">
                          {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </td>

                      {/* 5. Reported By */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2 text-[#475569] dark:text-[#a1a1aa]">
                          <UserCheck className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd] shrink-0" />
                          <span className="font-medium text-xs text-[#08215c] dark:text-[#f5f5f5] truncate max-w-[140px]">
                            {c.reporterName || 'Faculty Member'}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredCases.length === 0 && (
              <div className="p-10 text-center space-y-3">
                <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">
                  {cases.length === 0 ? 'No discipline cases found' : 'No cases matching your search.'}
                </p>
                <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto">
                  {cases.length === 0
                    ? 'There are currently no cases recorded. When teachers report an incident, it will appear here.'
                    : 'Try adjusting the department or severity filter.'}
                </p>
                {cases.length === 0 && (
                  <div className="pt-2 flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('/faculty/report')}
                      className="px-3 py-1.5 text-xs font-bold rounded-[6px] bg-[#08215c] text-white hover:bg-[#061845] transition-colors"
                    >
                      Report Incident
                    </button>
                    <button
                      type="button"
                      disabled={isSeeding}
                      onClick={handleSeedSampleData}
                      className="px-3 py-1.5 text-xs font-bold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#1f1f1f] text-[#08215c] dark:text-[#d4d4d8] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] transition-colors"
                    >
                      {isSeeding ? 'Adding...' : 'Add Sample Cases'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Table Pagination Footer */}
          {filteredCases.length > 0 && (
            <div className="flex items-center justify-between border-t border-[#edf2f9] dark:border-[#333333] px-5 py-3 bg-[#fafcff] dark:bg-[#202020]">
              <span className="text-xs text-[#556987] dark:text-[#a1a1aa]">
                Showing {Math.min(filteredCases.length, (page - 1) * 4 + 1)} to {Math.min(filteredCases.length, page * 4)} of {filteredCases.length} cases
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 text-xs font-semibold rounded-[4px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#1e1e1e] text-[#475569] dark:text-[#d4d4d8] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] disabled:opacity-40 disabled:pointer-events-none"
                >
                  Previous
                </button>
                <span className="text-xs font-medium text-[#08215c] dark:text-[#f5f5f5]">
                  Page {page} of {Math.max(1, Math.ceil(filteredCases.length / 4))}
                </span>
                <button
                  type="button"
                  disabled={page * 4 >= filteredCases.length}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1 text-xs font-bold rounded-[4px] bg-[#0b2568] dark:bg-[#333333] text-white hover:bg-[#081d52] dark:hover:bg-[#444444] disabled:opacity-40 disabled:pointer-events-none"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </SectionCard>

        {/* RECENT ACTIVITY TIMELINE */}
        <SectionCard>
          <SectionHeader
            icon={Clock}
            title="Recent Activity"
            action={
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#087a69] dark:text-[#34d399] bg-[#edfdf7] dark:bg-[#064e3b]/40 px-2 py-0.5 rounded border border-[#bbf7d0] dark:border-[#065f46]">
                LIVE UPDATES
              </span>
            }
          />

          <div className="p-5 space-y-4">
            {cases.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#64748b] dark:text-[#a1a1aa]">
                No recent activity.
              </div>
            ) : (
              cases.slice(0, 4).map((c, idx) => {
                const hasResolved = c.status === 'RESOLVED';
                const hasResponse = !!c.studentResponse;

                return (
                  <div
                    key={c.id || idx}
                    onClick={() => handleOpenCase(c)}
                    className="flex items-start gap-4 p-2 -mx-2 rounded-[6px] hover:bg-[#f8fafc] dark:hover:bg-[#202020] cursor-pointer transition-colors group"
                  >
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 shadow-xs ${
                          hasResolved
                            ? 'bg-[#087a69] text-white'
                            : hasResponse
                            ? 'bg-[#08215c] dark:bg-[#333333] text-white'
                            : c.severity === 'CRITICAL'
                            ? 'bg-[#dc2626] text-white'
                            : 'bg-[#f47b32] text-white'
                        }`}
                      >
                        {hasResolved ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                        ) : hasResponse ? (
                          <FileText className="w-3.5 h-3.5 text-white" />
                        ) : (
                          <Flame className="w-3.5 h-3.5 fill-white text-white" />
                        )}
                      </div>
                      {idx < Math.min(cases.length - 1, 3) && (
                        <div className="w-0.5 h-10 bg-[#e2e8f0] dark:bg-[#333333] my-1" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] group-hover:text-[#2563eb] dark:group-hover:text-[#60a5fa] transition-colors truncate">
                          {hasResolved
                            ? `Decision Made: Case #${c.id} for ${c.studentName}`
                            : hasResponse
                            ? `Student Submitted Response: ${c.studentName} (${c.usn || c.studentId})`
                            : `New Report Filed: ${c.studentName} (${c.usn || c.studentId})`}
                        </h3>
                        <span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] shrink-0">
                          {new Date(c.updatedAt || c.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                      <p className="text-xs text-[#556987] dark:text-[#CDCDCD] mt-0.5 leading-relaxed line-clamp-2">
                        {hasResolved
                          ? c.disciplinaryAction?.remarks || 'Discipline committee closed this case.'
                          : hasResponse
                          ? c.studentResponse?.explanation || 'Student provided written response.'
                          : c.description || 'New incident reported.'}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </SectionCard>
      </div>

      {/* DISMISS CONFIRMATION MODAL */}
      {showDismissConfirmModal && summonsCase && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setShowDismissConfirmModal(false)}
        >
          <div
            className="bg-white dark:bg-[#181818] border border-[#dbe3ef] dark:border-[#383838] rounded-[10px] shadow-2xl w-full max-w-md overflow-hidden text-[#08215c] dark:text-[#f1f5f9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-[8px] bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-[#08215c] dark:text-[#f1f5f9]">
                    Dismiss Urgent Case Notice?
                  </h2>
                  <p className="text-xs text-[#556987] dark:text-[#94a3b8] leading-relaxed">
                    You are dismissing the banner for <strong className="text-[#08215c] dark:text-[#f1f5f9]">Case #{summonsCase.id}</strong> ({summonsCase.categoryName || 'Disciplinary Case'}).
                  </p>
                </div>
              </div>

              <div className="p-3 bg-[#f8fafc] dark:bg-[#202020] rounded-[6px] border border-[#e2e8f0] dark:border-[#2e2e2e] text-[11px] text-[#556987] dark:text-[#94a3b8] leading-relaxed">
                This only hides the top notification banner for this session. The case remains active, scheduled, and accessible in the registry list below.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-3.5 border-t border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020]">
              <button
                type="button"
                onClick={() => setShowDismissConfirmModal(false)}
                className="px-3.5 py-2 text-xs font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] text-[#475569] dark:text-[#d4d4d8] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] transition-colors cursor-pointer"
              >
                Keep Banner
              </button>
              <button
                type="button"
                onClick={() => {
                  setSummonsDismissed(true);
                  setShowDismissConfirmModal(false);
                }}
                className="px-4 py-2 text-xs font-bold rounded-[6px] bg-[#f47b32] hover:bg-[#ea6b20] text-white transition-colors cursor-pointer shadow-xs"
              >
                Dismiss Notice
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EVIDENCE PREVIEW MODAL */}
      {previewEvidenceItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setPreviewEvidenceItem(null)}
        >
          <div
            className="bg-white dark:bg-[#181818] border border-[#dbe3ef] dark:border-[#383838] rounded-[10px] shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden text-[#08215c] dark:text-[#f1f5f9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020]">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#2563eb]" />
                <span className="text-xs font-bold truncate max-w-sm">
                  {previewEvidenceItem.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEvidenceItem(null)}
                className="p-1 rounded text-[#64748b] hover:text-[#08215c] dark:text-[#a1a1aa] dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center overflow-auto bg-slate-900/5 dark:bg-black/40 min-h-[250px]">
              <img
                src={previewEvidenceItem.url}
                alt={previewEvidenceItem.name}
                className="max-h-[60vh] max-w-full object-contain rounded border border-slate-200 dark:border-zinc-700 shadow-sm"
                onError={(e) => {
                  // Fallback if image fails to render
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
            <div className="flex items-center justify-between px-5 py-3 border-t border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020] text-xs">
              <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Verified Document Artifact</span>
              <button
                type="button"
                onClick={() => setPreviewEvidenceItem(null)}
                className="px-3 py-1.5 rounded-[6px] bg-[#08215c] dark:bg-[#333333] text-white font-medium hover:bg-[#061845]"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CASE DETAILS MODAL */}
      {selectedCaseForDetails && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setSelectedCaseForDetails(null)}
        >
          <div
            className="bg-white dark:bg-[#181818] border border-[#dbe3ef] dark:border-[#383838] rounded-[8px] shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden text-[#08215c] dark:text-[#f1f5f9]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-[6px] bg-[#08215c] text-white flex items-center justify-center font-bold text-xs">
                  {selectedCaseForDetails.studentName
                    ? selectedCaseForDetails.studentName.split(' ').map((n) => n[0]).slice(0, 2).join('')
                    : 'ST'}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-[#08215c] dark:text-[#f1f5f9]">
                      Case Details - #{selectedCaseForDetails.id}
                    </h2>
                    <StatusBadge
                      variant={
                        selectedCaseForDetails.status === 'RESOLVED'
                          ? 'verified'
                          : selectedCaseForDetails.status === 'STUDENT_RESPONSE_SUBMITTED' ||
                            selectedCaseForDetails.status === 'COMMITTEE_REVIEW'
                          ? 'urgent'
                          : 'watchlist'
                      }
                    >
                      {selectedCaseForDetails.status.replace(/_/g, ' ')}
                    </StatusBadge>
                  </div>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] font-medium">
                    Reported on {selectedCaseForDetails.createdAt ? new Date(selectedCaseForDetails.createdAt).toLocaleString() : 'Recent'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCaseForDetails(null)}
                className="p-1.5 rounded-[6px] text-[#64748b] hover:text-[#08215c] dark:text-[#a1a1aa] dark:hover:text-white hover:bg-[#e2e8f0] dark:hover:bg-[#2e2e2e] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 text-xs leading-relaxed">
              {/* Top Details Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#f8fafc] dark:bg-[#282828] p-4 rounded-[6px] border border-[#e2e8f0] dark:border-[#383838]">
                <MetadataItem
                  icon={User}
                  label="Student"
                  value={selectedCaseForDetails.studentName}
                />
                <MetadataItem
                  icon={GraduationCap}
                  label="USN"
                  value={selectedCaseForDetails.usn || selectedCaseForDetails.studentId || 'N/A'}
                />
                <MetadataItem
                  icon={Building}
                  label="Department & Semester"
                  value={`${selectedCaseForDetails.department || 'N/A'} - ${selectedCaseForDetails.semester || 'N/A'}`}
                />
                <MetadataItem
                  icon={UserCheck}
                  label="Reported By"
                  value={selectedCaseForDetails.reporterName || 'Faculty'}
                />
              </div>

              {/* Hearing Schedule Info if present */}
              {selectedCaseForDetails.hearingScheduled && (
                <div className="p-3.5 rounded-[6px] bg-[#fff1e7] dark:bg-[#381c0d]/30 border border-[#fed7aa] dark:border-[#7c2d12] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Scale className="w-4 h-4 text-[#f47b32] shrink-0" />
                    <div>
                      <span className="font-bold text-[#08215c] dark:text-[#fed7aa]">Scheduled Hearing Session:</span>{' '}
                      <span className="text-[#334155] dark:text-[#cbd5e1]">{selectedCaseForDetails.hearingScheduled}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold text-[#f47b32]">
                    <span>Room: {selectedCaseForDetails.hearingRoom || 'Committee Chamber'}</span>
                  </div>
                </div>
              )}

              {/* Classification & Location */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-[6px] border border-[#e2e8f0] dark:border-[#383838] bg-white dark:bg-[#181818] space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] dark:text-[#94a3b8]">
                    Violation Type
                  </span>
                  <div className="flex items-center gap-2">
                    <ViolationBadge
                      label={selectedCaseForDetails.violationClass || selectedCaseForDetails.categoryName}
                      tone={selectedCaseForDetails.violationTone || (selectedCaseForDetails.severity === 'CRITICAL' ? 'red' : 'blue')}
                    />
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838] bg-[#f8fafc] dark:bg-[#202020] text-[#08215c] dark:text-[#93c5fd]">
                      {selectedCaseForDetails.severity} SEVERITY
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-[6px] border border-[#e2e8f0] dark:border-[#383838] bg-white dark:bg-[#181818] space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] dark:text-[#94a3b8]">
                    Location
                  </span>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#08215c] dark:text-[#f1f5f9]">
                    <MapPin className="w-3.5 h-3.5 text-[#2563eb] shrink-0" />
                    <span>{selectedCaseForDetails.locationDetail || selectedCaseForDetails.location || 'Campus'}</span>
                  </div>
                </div>
              </div>

              {/* Incident Narrative */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#08215c] dark:text-[#f1f5f9] flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-[#2563eb]" />
                  <span>Incident Description</span>
                </h3>
                <div className="p-4 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#2a2a2a] text-[#334155] dark:text-[#cbd5e1] leading-relaxed whitespace-pre-wrap font-mono text-[11px]">
                  {selectedCaseForDetails.description || 'No description provided.'}
                </div>
              </div>

              {/* Evidence Items */}
              {selectedCaseForDetails.evidence && selectedCaseForDetails.evidence.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#08215c] dark:text-[#f1f5f9] flex items-center gap-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#2563eb]" />
                    <span>Attached Evidence ({selectedCaseForDetails.evidence.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedCaseForDetails.evidence.map((ev) => (
                      <EvidenceCard
                        key={ev.id}
                        fileName={ev.fileName || 'Evidence-Document.pdf'}
                        thumbnailUrl={ev.fileUrl}
                        verified={true}
                        onView={() => setPreviewEvidenceItem({ url: ev.fileUrl, name: ev.fileName || 'Evidence-Document' })}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Student Response Section */}
              {selectedCaseForDetails.studentResponse ? (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#08215c] dark:text-[#f1f5f9] flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-[#087a69]" />
                    <span>Student's Explanation</span>
                  </h3>
                  <div className="p-4 rounded-[6px] bg-[#edfdf7]/40 dark:bg-[#064e3b]/20 border border-[#bbf7d0] dark:border-[#065f46] text-[#065f46] dark:text-[#a7f3d0]">
                    <p className="font-semibold text-xs leading-relaxed">
                      "{selectedCaseForDetails.studentResponse.explanation}"
                    </p>
                    <p className="text-[10px] text-[#087a69] dark:text-[#34d399] mt-2 font-medium">
                      Submitted on {selectedCaseForDetails.studentResponse.submittedAt ? new Date(selectedCaseForDetails.studentResponse.submittedAt).toLocaleString() : 'Recorded'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-[#f8fafc] dark:bg-[#202020] rounded-[6px] border border-[#e2e8f0] dark:border-[#2e2e2e] text-[11px] text-[#64748b] dark:text-[#94a3b8] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#d97706] shrink-0" />
                  <span>The student has not submitted a response yet.</span>
                </div>
              )}

              {/* Disciplinary Action Resolution */}
              {selectedCaseForDetails.disciplinaryAction && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#08215c] dark:text-[#f1f5f9] flex items-center gap-2">
                    <Scale className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd]" />
                    <span>Action Taken & Decision</span>
                  </h3>
                  <div className="p-4 rounded-[6px] bg-[#eff6ff] dark:bg-[#1e293b]/40 border border-[#bfdbfe] dark:border-[#1e3a8a] text-[#1e40af] dark:text-[#93c5fd] space-y-1">
                    <p className="font-bold text-xs">{selectedCaseForDetails.disciplinaryAction.actionTypeName}</p>
                    <p className="text-xs leading-relaxed text-[#1e3a8a] dark:text-[#cbd5e1]">{selectedCaseForDetails.disciplinaryAction.remarks}</p>
                    <p className="text-[10px] text-[#3b82f6] dark:text-[#60a5fa] font-medium pt-1">
                      Assigned by {selectedCaseForDetails.disciplinaryAction.assignedBy} &middot; {selectedCaseForDetails.disciplinaryAction.createdAt ? new Date(selectedCaseForDetails.disciplinaryAction.createdAt).toLocaleDateString() : 'Recorded'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between px-6 py-3.5 border-t border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020]">
              <button
                type="button"
                onClick={() => setSelectedCaseForDetails(null)}
                className="px-4 py-2 text-xs font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] text-[#475569] dark:text-[#d4d4d8] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] transition-colors cursor-pointer"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = selectedCaseForDetails;
                  setSelectedCaseForDetails(null);
                  handleNavigateToFullReview(target);
                }}
                className="px-4 py-2 text-xs font-bold rounded-[6px] bg-[#08215c] dark:bg-[#333333] text-white hover:bg-[#061845] dark:hover:bg-[#444444] transition-colors flex items-center gap-2 cursor-pointer"
              >
                <span>Open Full Review</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
