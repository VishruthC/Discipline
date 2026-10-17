import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Badge } from '../../components/ui/badge';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { useCases } from '../../hooks/useData';
import { Search } from 'lucide-react';
import { CaseStatus, SeverityLevel } from '../../types';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';

const getStatusBadge = (status: CaseStatus) => {
  switch (status) {
    case 'REPORTED':
    case 'AWAITING_STUDENT_RESPONSE':
      return <Badge variant="warning">Awaiting Student</Badge>;
    case 'STUDENT_RESPONSE_SUBMITTED':
    case 'COMMITTEE_REVIEW':
      return <Badge variant="info">Ready for Review</Badge>;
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

export default function CommitteeCaseQueue() {
  const navigate = useNavigate();
  const { cases, loading } = useCases();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  if (loading) return <DashboardSkeleton />;

  
  // Sort by those needing review first
  const sortedCases = [...cases].sort((a, b) => {
    if (a.status === 'STUDENT_RESPONSE_SUBMITTED' && b.status !== 'STUDENT_RESPONSE_SUBMITTED') return -1;
    if (b.status === 'STUDENT_RESPONSE_SUBMITTED' && a.status !== 'STUDENT_RESPONSE_SUBMITTED') return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
  
  const filteredCases = sortedCases.filter(c => {
    const matchesSearch = c.studentName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          c.categoryName.toLowerCase().includes(searchTerm.toLowerCase());
                          
    if (statusFilter === 'ALL') return matchesSearch;
    if (statusFilter === 'REVIEW') return matchesSearch && (c.status === 'STUDENT_RESPONSE_SUBMITTED' || c.status === 'COMMITTEE_REVIEW');
    if (statusFilter === 'AWAITING') return matchesSearch && (c.status === 'REPORTED' || c.status === 'AWAITING_STUDENT_RESPONSE');
    if (statusFilter === 'RESOLVED') return matchesSearch && c.status === 'RESOLVED';
    
    return matchesSearch;
  });

  return (
    <div className="space-y-6 max-w-6xl animate-slide-up">
      <div className="border-b border-gray-200 dark:border-[#333333] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-[#f1f5f9]">Case Queue</h1>
        <p className="text-sm text-gray-500 dark:text-[#94a3b8] mt-1">Manage and review active disciplinary cases.</p>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500 dark:text-[#94a3b8]" />
          <Input 
            placeholder="Search cases..." 
            className="pl-9 w-full" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-48">
           <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
             <option value="ALL">All Statuses</option>
             <option value="REVIEW">Ready for Review</option>
             <option value="AWAITING">Awaiting Student</option>
             <option value="RESOLVED">Resolved</option>
           </Select>
        </div>
      </div>

      <div className="border border-gray-200 dark:border-[#333333] rounded-lg bg-white dark:bg-[#282828] overflow-hidden">
        {/* Mobile View */}
        <div className="md:hidden flex flex-col divide-y divide-gray-100 dark:divide-[#333333]">
          {filteredCases.map((c) => (
            <div 
              key={c.id} 
              className="p-4 flex flex-col gap-3 hover:bg-gray-50 dark:hover:bg-[#282828] cursor-pointer transition-colors"
              onClick={() => navigate(`/committee/queue/${c.id}`)}
            >
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-medium text-sm text-gray-900 dark:text-[#f1f5f9]">{c.studentName}</h4>
                  <p className="text-xs text-gray-500 dark:text-[#94a3b8] mt-0.5">{c.categoryName}</p>
                </div>
                {getStatusBadge(c.status)}
              </div>
              <div className="flex justify-between items-center">
                 <p className="text-xs text-gray-500 dark:text-[#94a3b8]">ID: {c.id.split('-')[1]} • {new Date(c.incidentDate).toLocaleDateString()}</p>
                 {getSeverityBadge(c.severity)}
              </div>
            </div>
          ))}
        </div>

        {/* Desktop View */}
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50 dark:bg-[#282828] hover:bg-gray-50 dark:hover:bg-[#282828] border-b-gray-200 dark:border-[#333333]">
                <TableHead className="font-medium text-gray-900 dark:text-[#f1f5f9] w-24">Case ID</TableHead>
                <TableHead className="font-medium text-gray-900 dark:text-[#f1f5f9]">Student</TableHead>
                <TableHead className="font-medium text-gray-900 dark:text-[#f1f5f9]">Category</TableHead>
                <TableHead className="font-medium text-gray-900 dark:text-[#f1f5f9]">Severity</TableHead>
                <TableHead className="font-medium text-gray-900 dark:text-[#f1f5f9]">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCases.map((c) => (
                <TableRow 
                  key={c.id} 
                  className="cursor-pointer hover:bg-gray-50 dark:hover:bg-[#282828]"
                  onClick={() => navigate(`/committee/queue/${c.id}`)}
                >
                  <TableCell className="text-gray-500 dark:text-[#94a3b8] text-xs">{c.id.split('-')[1]}</TableCell>
                  <TableCell className="font-medium text-gray-900 dark:text-[#f1f5f9]">{c.studentName}</TableCell>
                  <TableCell className="text-gray-700 dark:text-[#cbd5e1]">{c.categoryName}</TableCell>
                  <TableCell>{getSeverityBadge(c.severity)}</TableCell>
                  <TableCell>{getStatusBadge(c.status)}</TableCell>
                </TableRow>
              ))}
              {filteredCases.length === 0 && (
                 <TableRow>
                   <TableCell colSpan={5} className="h-24 text-center text-gray-500 dark:text-[#94a3b8]">
                     No cases found matching your criteria.
                   </TableCell>
                 </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
