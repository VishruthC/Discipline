import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Badge } from '../../components/ui/badge';
import { Input } from '../../components/ui/input';
import { useCases } from '../../hooks/useData';
import { useAuth } from '../../contexts/AuthContext';
import { Search } from 'lucide-react';
import { CaseStatus, SeverityLevel } from '../../types';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';

const getStatusBadge = (status: CaseStatus) => {
  switch (status) {
    case 'REPORTED':
    case 'HOD_REVIEW':
      return <Badge variant="secondary">Under HOD Review</Badge>;
    case 'AWAITING_STUDENT_RESPONSE':
      return <Badge variant="warning">Awaiting Student</Badge>;
    case 'STUDENT_RESPONSE_SUBMITTED':
    case 'COMMITTEE_REVIEW':
      return <Badge variant="info">Under Review</Badge>;
    case 'RESOLVED':
      return <Badge variant="success">Resolved</Badge>;
    default:
      return <Badge variant="secondary">{status.replace(/_/g, ' ')}</Badge>;
  }
};

export default function FacultyReports() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { cases, loading } = useCases();
  const [searchTerm, setSearchTerm] = useState('');
  if (loading) return <DashboardSkeleton />;

  
  const reports = cases.filter(c => c.reportedBy === user?.id);
  
  const filteredReports = reports.filter(c => 
    c.studentName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.categoryName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-6xl animate-slide-up">
      <div className="border-b border-gray-200 dark:border-[#333333] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-[#f5f5f5]">My Reports</h1>
        <p className="text-sm text-gray-500 dark:text-[#a1a1aa] mt-1">Track the status of violations you have reported.</p>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500 dark:text-[#a1a1aa]" />
          <Input 
            placeholder="Search reports..." 
            className="pl-9 w-full" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {filteredReports.length === 0 ? (
        <div className="border border-dashed border-gray-200 dark:border-[#383838] rounded-lg p-12 text-center">
          <p className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5]">No reports found</p>
          <p className="text-sm text-gray-500 dark:text-[#a1a1aa] mt-1">Try adjusting your search terms.</p>
        </div>
      ) : (
        <div className="border border-gray-200 dark:border-[#333333] rounded-lg bg-white dark:bg-[#1e1e1e] overflow-hidden">
          {/* Mobile View */}
          <div className="md:hidden flex flex-col divide-y divide-gray-100 dark:divide-[#333333]">
            {filteredReports.map((c) => (
              <div 
                key={c.id} 
                className="p-4 flex flex-col gap-3 hover:bg-gray-50 dark:hover:bg-[#262626] cursor-pointer transition-colors"
                onClick={() => navigate(`/faculty/reports/${encodeURIComponent(c.id)}`)}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-medium text-sm text-gray-900 dark:text-[#f5f5f5]">{c.studentName}</h4>
                    <p className="text-xs text-gray-500 dark:text-[#a1a1aa] mt-0.5">{c.categoryName}</p>
                  </div>
                  {getStatusBadge(c.status)}
                </div>
                <p className="text-xs text-gray-500 dark:text-[#a1a1aa]">ID: {c.id} • {new Date(c.incidentDate).toLocaleDateString()}</p>
              </div>
            ))}
          </div>

          {/* Desktop View */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50 dark:bg-[#262626] hover:bg-gray-50 dark:hover:bg-[#262626] border-b-gray-200 dark:border-b-[#333333]">
                  <TableHead className="font-medium text-gray-900 dark:text-[#f5f5f5] w-28">Case ID</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f5f5f5]">Student</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f5f5f5]">Date</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f5f5f5]">Category</TableHead>
                  <TableHead className="font-medium text-gray-900 dark:text-[#f5f5f5]">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReports.map((c) => (
                  <TableRow 
                    key={c.id} 
                    className="cursor-pointer hover:bg-gray-50 dark:hover:bg-[#262626]"
                    onClick={() => navigate(`/faculty/reports/${encodeURIComponent(c.id)}`)}
                  >
                    <TableCell className="text-gray-500 dark:text-[#a1a1aa] text-xs font-mono">{c.id}</TableCell>
                    <TableCell className="font-medium text-gray-900 dark:text-[#f5f5f5]">{c.studentName}</TableCell>
                    <TableCell className="text-gray-500 dark:text-[#a1a1aa]">{new Date(c.incidentDate).toLocaleDateString()}</TableCell>
                    <TableCell>{c.categoryName}</TableCell>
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
