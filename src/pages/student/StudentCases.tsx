import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Badge } from '../../components/ui/badge';
import { useCases } from '../../hooks/useData';
import { useAuth } from '../../contexts/AuthContext';
import { isOwnCase } from '../../lib/utils';
import { CaseStatus, SeverityLevel } from '../../types';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';

const getStatusBadge = (status: CaseStatus) => {
  switch (status) {
    case 'REPORTED':
    case 'HOD_REVIEW':
      return <Badge variant="secondary">Under HOD Review</Badge>;
    case 'AWAITING_STUDENT_RESPONSE':
      return <Badge variant="warning">Action Required</Badge>;
    case 'STUDENT_RESPONSE_SUBMITTED':
    case 'COMMITTEE_REVIEW':
      return <Badge variant="info">Under Review</Badge>;
    case 'RESOLVED':
      return <Badge variant="success">Resolved</Badge>;
    default:
      return <Badge variant="secondary">{status.replace(/_/g, ' ')}</Badge>;
  }
};

const getSeverityBadge = (severity: SeverityLevel) => {
  switch (severity) {
    case 'CRITICAL':
    case 'MAJOR':
      return <Badge variant="destructive">{severity}</Badge>;
    case 'MODERATE':
      return <Badge variant="warning">{severity}</Badge>;
    case 'MINOR':
      return <Badge variant="outline">{severity}</Badge>;
    default:
      return <Badge>{severity}</Badge>;
  }
};

export default function StudentCases() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cases, loading } = useCases();
  if (loading) return <DashboardSkeleton />;

  // RBAC: a student only ever sees cases filed against them
  const myCases = cases.filter(c => isOwnCase(c, user));

  return (
    <div className="space-y-6 max-w-5xl animate-slide-up">
      <div className="border-b border-gray-200 dark:border-[#333333] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-[#f1f5f9]">Disciplinary History</h1>
        <p className="text-sm text-gray-500 dark:text-[#94a3b8] mt-1">A complete record of all incidents reported against you.</p>
      </div>

      {myCases.length === 0 ? (
        <div className="border border-dashed border-gray-200 dark:border-[#333333] rounded-lg p-12 text-center">
          <p className="text-sm font-medium text-gray-900 dark:text-[#f1f5f9]">No cases found</p>
          <p className="text-sm text-gray-500 dark:text-[#94a3b8] mt-1">You have a clean disciplinary record.</p>
        </div>
      ) : (
        <div className="border border-gray-200 dark:border-[#333333] rounded-lg bg-white dark:bg-[#282828] overflow-hidden">
          {/* Mobile View */}
          <div className="md:hidden flex flex-col divide-y divide-gray-100 dark:divide-[#333333]">
            {myCases.map((c) => (
              <div 
                key={c.id} 
                className="p-4 flex flex-col gap-3 hover:bg-gray-50 dark:hover:bg-[#282828] cursor-pointer transition-colors"
                onClick={() => navigate(`/student/cases/${encodeURIComponent(c.id)}`)}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-medium text-sm text-gray-900 dark:text-[#f1f5f9]">{c.categoryName}</h4>
                    <p className="text-xs text-gray-500 dark:text-[#94a3b8] mt-0.5">{new Date(c.incidentDate).toLocaleDateString()}</p>
                  </div>
                  {getStatusBadge(c.status)}
                </div>
                <div>
                  {getSeverityBadge(c.severity)}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop View */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50 dark:bg-[#282828] hover:bg-gray-50 dark:hover:bg-[#282828] border-b-gray-200 dark:border-b-[#1e2c4a]">
                  <TableHead className="font-medium text-gray-900 dark:text-[#f1f5f9]">Incident Date</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f1f5f9]">Category</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f1f5f9]">Severity</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f1f5f9]">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {myCases.map((c) => (
                  <TableRow 
                    key={c.id} 
                    className="cursor-pointer hover:bg-gray-50 dark:hover:bg-[#282828]"
                    onClick={() => navigate(`/student/cases/${encodeURIComponent(c.id)}`)}
                  >
                    <TableCell className="text-gray-500 dark:text-[#94a3b8]">{new Date(c.incidentDate).toLocaleDateString()}</TableCell>
                    <TableCell className="font-medium text-gray-900 dark:text-[#f1f5f9]">{c.categoryName}</TableCell>
                    <TableCell>{getSeverityBadge(c.severity)}</TableCell>
                    <TableCell>{getStatusBadge(c.status)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
