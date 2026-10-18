import React from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { useFacultyCases } from '../../hooks/useFacultyCases';
import { AlertTriangle, ArrowLeft, FileText, User } from 'lucide-react';
import { CaseStatus } from '../../types';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import { facultyStatusLabel, severityLabel } from '../../lib/facultyCases';

const getStatusBadge = (status: CaseStatus) => {
  switch (status) {
    case 'REPORTED':
    case 'HOD_REVIEW':
      return <Badge variant="secondary">Awaiting HOD review</Badge>;
    case 'AWAITING_STUDENT_RESPONSE':
      return <Badge variant="warning">Awaiting student response</Badge>;
    case 'STUDENT_RESPONSE_SUBMITTED':
    case 'COMMITTEE_REVIEW':
      return <Badge variant="info">Under committee review</Badge>;
    case 'ACTION_ASSIGNED':
      return <Badge variant="info">Decision recorded — action pending</Badge>;
    case 'RESOLVED':
      return <Badge variant="success">Closed — decision recorded</Badge>;
    default:
      return <Badge variant="outline">{facultyStatusLabel(status)}</Badge>;
  }
};

export default function FacultyReportDetails() {
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { cases, loading, error, refresh } = useFacultyCases();
  if (loading) return <DashboardSkeleton />;

  const rawId = params['*'] || params.id || location.pathname.split('/faculty/reports/')[1] || '';
  const decodedId = decodeURIComponent(rawId);
  // The list only ever contains this member's own reports, so a case outside
  // it is genuinely not theirs — no separate authorisation path exists.
  const caseData = cases.find(
    (c) => c.id === decodedId || c.id === rawId || c.id.toLowerCase() === decodedId.toLowerCase()
  );

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center space-y-3" role="alert">
        <AlertTriangle className="w-8 h-8 text-[#dc2626] dark:text-[#f87171]" />
        <p className="text-gray-900 dark:text-[#f5f5f5] font-medium">This report could not be loaded</p>
        <p className="text-sm text-gray-500 dark:text-[#a1a1aa] max-w-md">
          Nothing is being reported as missing. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => void refresh?.()}
          className="px-3 py-1.5 text-xs font-bold rounded-[6px] bg-[#08215c] dark:bg-[#333333] text-white hover:bg-[#061845] dark:hover:bg-[#444444] cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!caseData) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center space-y-2">
        <p className="text-gray-900 dark:text-[#f5f5f5] font-medium">Report not found</p>
        <p className="text-sm text-gray-500 dark:text-[#a1a1aa] max-w-md">
          This case is not among the reports you filed. Reports filed by other members are not accessible here.
        </p>
        <Button variant="link" onClick={() => navigate('/faculty/reports')}>Return to reports</Button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-8 pb-12 animate-slide-up">
      <div>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate('/faculty/reports')} 
          className="-ml-2 mb-4 text-gray-500 dark:text-[#94a3b8] hover:text-gray-900 dark:hover:text-[#f1f5f9] hover:bg-gray-100 dark:hover:bg-[#282828]"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Reports
        </Button>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-gray-200 dark:border-[#333333] pb-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-[#f5f5f5]">Incident Report</h1>
            <p className="text-sm text-gray-500 dark:text-[#a1a1aa] mt-1">ID: {caseData.id}</p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant={caseData.severity === 'MINOR' ? 'outline' : 'destructive'}>{severityLabel(caseData.severity)}</Badge>
            {getStatusBadge(caseData.status)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-8">
          
          <section>
            <h2 className="text-lg font-medium text-gray-900 dark:text-[#f5f5f5] mb-4">Student Information</h2>
            <div className="flex items-center gap-4 p-4 border border-gray-200 dark:border-[#333333] rounded-md bg-white dark:bg-[#1e1e1e]">
              <div className="h-10 w-10 rounded-full bg-gray-100 dark:bg-[#262626] flex items-center justify-center text-gray-500 dark:text-[#93c5fd] shrink-0 border border-gray-200 dark:border-[#333333]">
                <User className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5]">{caseData.studentName}</p>
                <p className="text-xs text-gray-500 dark:text-[#a1a1aa]">
                  {caseData.usn ? `USN: ${caseData.usn}` : `Student ID: ${caseData.studentId}`}
                </p>
                {caseData.department && (
                  <p className="text-xs text-gray-500 dark:text-[#a1a1aa]">
                    {caseData.department}
                    {caseData.semester ? ` — ${caseData.semester}` : ''}
                  </p>
                )}
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-medium text-gray-900 dark:text-[#f5f5f5] mb-4">Report Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-8">
              <div>
                <dt className="text-sm font-medium text-gray-500 dark:text-[#a1a1aa]">Category</dt>
                <dd className="mt-1 text-sm text-gray-900 dark:text-[#f5f5f5]">{caseData.categoryName}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500 dark:text-[#a1a1aa]">Date of Incident</dt>
                <dd className="mt-1 text-sm text-gray-900 dark:text-[#f5f5f5]">{new Date(caseData.incidentDate).toLocaleDateString()}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-medium text-gray-500 dark:text-[#a1a1aa]">Location</dt>
                <dd className="mt-1 text-sm text-gray-900 dark:text-[#f5f5f5]">{caseData.location || 'Not specified'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-medium text-gray-500 dark:text-[#a1a1aa]">Description</dt>
                <dd className="mt-1 text-sm text-gray-900 dark:text-[#f5f5f5] leading-relaxed whitespace-pre-wrap">
                  {caseData.description}
                </dd>
              </div>
            </div>
          </section>

          {caseData.evidence && caseData.evidence.length > 0 && (
            <section className="pt-6 border-t border-gray-100 dark:border-[#333333]">
              <h2 className="text-lg font-medium text-gray-900 dark:text-[#f5f5f5] mb-4">Attached Evidence</h2>
              <ul className="divide-y divide-gray-100 dark:divide-[#333333] border border-gray-200 dark:border-[#333333] rounded-md bg-white dark:bg-[#1e1e1e]">
                {caseData.evidence.map(ev => (
                  <li key={ev.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                    <div className="flex items-center min-w-0">
                      <FileText className="w-4 h-4 text-gray-400 dark:text-[#a1a1aa] mr-3 shrink-0" />
                      <span className="font-medium text-gray-900 dark:text-[#f5f5f5] truncate">{ev.fileName}</span>
                    </div>
                    {ev.fileUrl ? (
                      <a
                        href={ev.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-xs font-medium text-blue-600 dark:text-[#93c5fd] hover:underline"
                      >
                        Open file
                      </a>
                    ) : (
                      <span className="shrink-0 text-xs text-gray-400 dark:text-[#a1a1aa]">
                        No file attached
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {caseData.studentResponse && (
            <section className="pt-6 border-t border-gray-100 dark:border-[#333333]">
              <h2 className="text-lg font-medium text-gray-900 dark:text-[#f5f5f5] mb-4">Student Response</h2>
              <div className="bg-gray-50 dark:bg-[#181818] border border-gray-200 dark:border-[#333333] rounded-md p-4 text-sm text-gray-900 dark:text-[#f5f5f5] leading-relaxed whitespace-pre-wrap">
                <p className="text-xs text-gray-500 dark:text-[#a1a1aa] mb-2 font-medium">Submitted on {new Date(caseData.studentResponse.submittedAt).toLocaleDateString()}</p>
                {caseData.studentResponse.explanation}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Timeline / Resolution */}
        <div className="space-y-8">
           <section>
            <h2 className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5] uppercase tracking-wider mb-4">Investigation Timeline</h2>
            <div className="space-y-6">
              <div className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-gray-400 dark:bg-gray-500 mt-1.5 shrink-0" />
                  <div className="w-px h-full bg-gray-200 dark:bg-[#333333] my-2" />
                </div>
                <div className="pb-2">
                  <p className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5]">Report Filed</p>
                  <p className="text-xs text-gray-500 dark:text-[#a1a1aa] mt-0.5">{new Date(caseData.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
              
              {caseData.studentResponse && (
                <div className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="w-2.5 h-2.5 rounded-full bg-gray-400 dark:bg-gray-500 mt-1.5 shrink-0" />
                    <div className="w-px h-full bg-gray-200 dark:bg-[#333333] my-2" />
                  </div>
                  <div className="pb-2">
                    <p className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5]">Student Responded</p>
                    <p className="text-xs text-gray-500 dark:text-[#a1a1aa] mt-0.5">{new Date(caseData.studentResponse.submittedAt).toLocaleDateString()}</p>
                  </div>
                </div>
              )}
              
              {caseData.disciplinaryAction ? (
                <div className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="w-2.5 h-2.5 rounded-full bg-gray-900 dark:bg-[#93c5fd] mt-1.5 shrink-0" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5]">Case Resolved</p>
                    <p className="text-xs text-gray-500 dark:text-[#a1a1aa] mt-0.5">Decision reached by committee</p>
                  </div>
                </div>
              ) : (
                <div className="flex gap-4 opacity-50">
                  <div className="flex flex-col items-center">
                    <div className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-600 mt-1.5 shrink-0" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500 dark:text-[#a1a1aa]">Resolution Pending</p>
                  </div>
                </div>
              )}
            </div>
          </section>

          {caseData.disciplinaryAction && (
             <section className="bg-gray-50 dark:bg-[#1e1e1e] rounded-lg p-5 border border-gray-200 dark:border-[#333333]">
                <h2 className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5] uppercase tracking-wider mb-4">Official Decision</h2>
                <div>
                  <dt className="text-xs font-medium text-gray-500 dark:text-[#a1a1aa]">Assigned Action</dt>
                  <dd className="mt-1 text-sm font-medium text-gray-900 dark:text-[#f5f5f5]">{caseData.disciplinaryAction.actionTypeName}</dd>
                </div>
                {caseData.disciplinaryAction.remarks && (
                  <div className="mt-4 pt-4 border-t border-gray-200 dark:border-[#333333]">
                    <dt className="text-xs font-medium text-gray-500 dark:text-[#a1a1aa]">Remarks</dt>
                    <dd className="mt-1 text-sm text-gray-800 dark:text-[#d4d4d8] leading-relaxed">{caseData.disciplinaryAction.remarks}</dd>
                  </div>
                )}
             </section>
          )}
        </div>

      </div>
    </div>
  );
}
