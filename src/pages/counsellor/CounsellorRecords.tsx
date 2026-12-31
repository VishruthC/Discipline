import React, { useState } from 'react';
import { useCounsellingRecords, useUsers, useCases } from '../../hooks/useData';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { userFacingError } from '../../lib/errorMessages';
import { matchStudentByUsn, StudentOption } from '../../lib/studentSearch';
import { StudentMatchHint } from '../../components/common/StudentMatchHint';
import { StudentUsnInput } from '../../components/common/StudentUsnInput';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';
import { LinkedCase } from '../../components/institutional/LinkedCase';
import { isCounsellingFollowUpDue } from '../../lib/counselling';
import {
  SectionCard,
  SectionHeader,
  StatusBadge,
} from '../../components/institutional/DesignSystem';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Clock,
  User
} from 'lucide-react';
import { CounsellingRecord, CounsellingStatus, Case } from '../../types';

const emptyForm = {
  id: '',
  studentUsn: '',
  studentName: '',
  counsellor: '',
  counsellingDate: new Date().toISOString().slice(0, 10),
  reason: '',
  discussionSummary: '',
  advice: '',
  followUpDate: '',
  status: 'ONGOING' as CounsellingStatus,
  caseId: ''
};

export default function CounsellorRecords() {
  const { user } = useAuth();
  const { records, loading, refresh } = useCounsellingRecords();
  const { users } = useUsers();
  const { cases } = useCases();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusTab, setStatusTab] = useState<'ALL' | 'ONGOING' | 'COMPLETED'>('ALL');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [matchedStudent, setMatchedStudent] = useState<StudentOption | null>(null);

  // Auto-fill from registered records: resolve the USN to a student and fill
  // every related field this form has.
  const applyStudentMatch = (match: StudentOption | null) => {
    setMatchedStudent(match);
    if (match) {
      setFormData(prev => ({
        ...prev,
        studentUsn: match.usn,
        studentName: match.fullName
      }));
    }
  };
  const [recordToDelete, setRecordToDelete] = useState<CounsellingRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [selectedCase, setSelectedCase] = useState<Case | null>(null);
  const [caseQuery, setCaseQuery] = useState('');

  if (loading) {
    return <DashboardSkeleton />;
  }

  const isFollowUpDue = (r: CounsellingRecord) => isCounsellingFollowUpDue(r);

  const filtered = records
    .filter(r => statusTab === 'ALL' || r.status === statusTab)
    .filter(r => {
      const q = searchTerm.toLowerCase().trim();
      if (!q) return true;
      return (
        r.studentName?.toLowerCase().includes(q) ||
        r.studentUsn?.toLowerCase().includes(q) ||
        r.counsellor?.toLowerCase().includes(q) ||
        r.reason?.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => new Date(b.counsellingDate).getTime() - new Date(a.counsellingDate).getTime());

  const caseById = new Map(cases.map(c => [c.id, c]));

  // Resolve from record state as well as picker state, so a record opened
  // before the case list finishes loading still shows its link.
  const linkedCase = selectedCase ?? (formData.caseId ? caseById.get(formData.caseId) ?? null : null);

  // Only the selected student's cases are offered as links, so a session can
  // never be attached to another student's case by mistake.
  const linkableCases = cases.filter((c) => {
    if (!formData.studentUsn.trim()) return true;
    const usn = (c.usn || c.studentId || '').trim().toUpperCase();
    return usn === formData.studentUsn.trim().toUpperCase();
  });

  const caseMatchesQuery = (c: Case) => {
    const query = caseQuery.trim().toLowerCase();
    if (!query) return false;
    return [c.id, c.categoryName, c.studentName, c.usn].some((value) =>
      (value || '').toLowerCase().includes(query)
    );
  };

  const matchingCases = linkableCases.filter(caseMatchesQuery).slice(0, 8);

  const clearCaseLink = () => {
    setSelectedCase(null);
    setFormData(prev => ({ ...prev, caseId: '' }));
    setCaseQuery('');
  };

  const chooseCase = (c: Case) => {
    setSelectedCase(c);
    setFormData(prev => ({
      ...prev,
      caseId: c.id,
      studentUsn: c.usn || prev.studentUsn,
      studentName: c.studentName || prev.studentName,
    }));
    if (c.usn) setMatchedStudent(matchStudentByUsn(c.usn, users));
    setCaseQuery('');
  };

  const openAdd = () => {
    setFormData({ ...emptyForm, counsellor: user?.fullName || '' });
    setMatchedStudent(null);
    setSelectedCase(null);
    setCaseQuery('');
    setFormError(null);
    setIsEditing(false);
    setIsFormOpen(true);
  };

  const openEdit = (r: CounsellingRecord) => {
    setFormData({
      id: r.id,
      studentUsn: r.studentUsn,
      studentName: r.studentName,
      counsellor: r.counsellor,
      counsellingDate: r.counsellingDate?.slice(0, 10) || '',
      reason: r.reason || '',
      discussionSummary: r.discussionSummary || '',
      advice: r.advice || '',
      followUpDate: r.followUpDate?.slice(0, 10) || '',
      status: r.status,
      caseId: r.caseId || ''
    });
    setMatchedStudent(matchStudentByUsn(r.studentUsn, users));
    const linked = r.caseId ? cases.find(c => c.id === r.caseId) || null : null;
    setSelectedCase(linked);
    setCaseQuery('');
    setFormError(null);
    setIsEditing(true);
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.studentUsn.trim() && !formData.studentName.trim()) {
      setFormError('Student USN or name is required.');
      return;
    }
    if (!formData.reason.trim()) {
      setFormError('The reason for counselling is required.');
      return;
    }

    setIsSaving(true);
    try {
      if (isEditing && formData.id) {
        await api.updateCounsellingRecord(formData.id, {
          studentUsn: formData.studentUsn.trim(),
          studentName: formData.studentName.trim(),
          counsellor: formData.counsellor.trim(),
          counsellingDate: formData.counsellingDate,
          reason: formData.reason.trim(),
          discussionSummary: formData.discussionSummary.trim() || undefined,
          advice: formData.advice.trim() || undefined,
          followUpDate: formData.followUpDate || undefined,
          status: formData.status,
          caseId: formData.caseId || ''
        });
        setActionNotice({ type: 'success', message: 'Counselling record updated.' });
      } else {
        await api.createCounsellingRecord({
          id: `cn-${Date.now()}`,
          studentUsn: formData.studentUsn.trim(),
          studentName: formData.studentName.trim(),
          counsellor: formData.counsellor.trim(),
          counsellingDate: formData.counsellingDate,
          reason: formData.reason.trim(),
          discussionSummary: formData.discussionSummary.trim() || undefined,
          advice: formData.advice.trim() || undefined,
          followUpDate: formData.followUpDate || undefined,
          status: formData.status,
          caseId: formData.caseId || undefined,
          createdBy: user?.id,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
        setActionNotice({ type: 'success', message: 'Counselling session recorded.' });
      }
      setIsFormOpen(false);
      if (refresh) await refresh();
    } catch (err: any) {
      console.error('Error saving counselling record:', err);
      setFormError(userFacingError(err, 'This counselling record could not be saved. Please try again.'));
    }
    setIsSaving(false);
  };

  const handleDelete = async () => {
    if (!recordToDelete) return;
    setIsDeleting(true);
    try {
      await api.deleteCounsellingRecord(recordToDelete.id);
      setActionNotice({ type: 'success', message: 'Counselling record removed.' });
      setRecordToDelete(null);
      if (refresh) await refresh();
    } catch (err: any) {
      console.error('Error deleting record:', err);
      setActionNotice({ type: 'error', message: 'Failed to delete record.' });
    }
    setIsDeleting(false);
  };

  return (
    <div className="space-y-5 max-w-6xl pb-12 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight">
            Counselling Records
          </h1>
          <p className="text-xs text-[#556987] dark:text-[#a1a1aa] mt-1 font-medium">
            Maintain counselling sessions, advice provided, and follow-up schedules.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] bg-[#f47b32] hover:bg-[#ea6b20] text-white text-xs font-bold tracking-wide uppercase transition-colors shadow-xs shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Record</span>
        </button>
      </div>

      {/* Notice */}
      {actionNotice && (
        <div className={`p-3 rounded-[6px] border flex items-center justify-between gap-2 text-xs font-bold ${
          actionNotice.type === 'success'
            ? 'bg-[#edfdf7] dark:bg-[#064e3b]/30 border-[#bbf7d0] dark:border-[#065f46] text-[#087a69] dark:text-[#34d399]'
            : 'bg-[#fef2f2] dark:bg-[#ef4444]/10 border-[#fecaca] dark:border-[#ef4444]/40 text-[#b91c1c] dark:text-[#f87171]'
        }`}>
          <span className="flex items-center gap-2">
            {actionNotice.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {actionNotice.message}
          </span>
          <button type="button" onClick={() => setActionNotice(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#333333] rounded-[8px] p-2.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#64748b] dark:text-[#a1a1aa] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by student, USN, counsellor, or reason..."
            className="w-full text-xs pl-8 pr-3 py-1.5 bg-[#f8fafc] dark:bg-[#282828] border border-[#e2e8f0] dark:border-[#383838] focus:border-[#2563eb] rounded-[6px] outline-none text-[#08215c] dark:text-[#f5f5f5]"
          />
        </div>
        <div className="flex items-center gap-1.5 p-1 bg-[#f1f5f9] dark:bg-[#252525] rounded-[6px] border border-[#dbe3ef] dark:border-[#333333]">
          {(['ALL', 'ONGOING', 'COMPLETED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusTab(tab)}
              className={`px-3 py-1 text-xs font-bold rounded-[4px] transition-colors cursor-pointer ${
                statusTab === tab
                  ? 'bg-white dark:bg-[#181818] text-[#08215c] dark:text-[#f1f5f9] shadow-xs'
                  : 'text-[#556987] dark:text-[#a1a1aa] hover:text-[#08215c] dark:hover:text-white'
              }`}
            >
              {tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Records Table */}
      <SectionCard>
        <SectionHeader
          icon={User}
          title="Counselling Sessions"
          badge={
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569] dark:text-[#a1a1aa] bg-[#f1f5f9] dark:bg-[#262626] px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838]">
              {filtered.length} RECORD{filtered.length === 1 ? '' : 'S'}
            </span>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#e6edf8] dark:border-[#333333] bg-[#f8fafc] dark:bg-[#202020] text-[10px] font-bold text-[#556987] dark:text-[#a1a1aa] uppercase tracking-wider">
                <th className="py-2.5 px-4">Student</th>
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Reason</th>
                <th className="py-2.5 px-4">Case</th>
                <th className="py-2.5 px-4">Counsellor</th>
                <th className="py-2.5 px-4">Follow-up</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf2f9] dark:divide-[#333333]">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#f8fafc] dark:hover:bg-[#262626] transition-colors">
                  <td className="py-3 px-4">
                    <p className="font-bold text-[#08215c] dark:text-[#f5f5f5]">{r.studentName || '—'}</p>
                    <p className="text-[11px] text-[#2563eb] dark:text-[#60a5fa] font-medium">{r.studentUsn || '—'}</p>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap text-[#08215c] dark:text-[#f5f5f5] font-semibold">
                    {new Date(r.counsellingDate).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 max-w-[220px]">
                    <p className="text-[#08215c] dark:text-[#f5f5f5] truncate">{r.reason}</p>
                    {r.advice && (
                      <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] truncate">{r.advice}</p>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <LinkedCase
                      caseId={r.caseId}
                      caseRecord={r.caseId ? caseById.get(r.caseId) : null}
                    />
                  </td>
                  <td className="py-3 px-4 text-[#475569] dark:text-[#a1a1aa] truncate max-w-[140px]">{r.counsellor || '—'}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {r.followUpDate ? (
                      <span className={`flex items-center gap-1 font-semibold ${isFollowUpDue(r) ? 'text-[#dc2626] dark:text-[#f87171]' : 'text-[#475569] dark:text-[#a1a1aa]'}`}>
                        <Clock className="w-3 h-3" />
                        {new Date(r.followUpDate).toLocaleDateString()}
                        {isFollowUpDue(r) && <span className="text-[9px] font-bold uppercase">• DUE</span>}
                      </span>
                    ) : (
                      <span className="text-[#94a3b8]">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge variant={r.status === 'COMPLETED' ? 'verified' : 'pending'}>
                      {r.status}
                    </StatusBadge>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        className="p-1.5 rounded-[6px] text-[#64748b] dark:text-[#a1a1aa] hover:text-[#08215c] dark:hover:text-white hover:bg-[#e2e8f0] dark:hover:bg-[#2e2e2e] transition-colors cursor-pointer"
                        aria-label={`Edit record for ${r.studentName}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecordToDelete(r)}
                        className="p-1.5 rounded-[6px] text-[#64748b] dark:text-[#a1a1aa] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                        aria-label={`Delete record for ${r.studentName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div className="p-10 text-center">
              <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">
                {records.length === 0 ? 'No counselling records yet' : 'No records match your filter'}
              </p>
              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] max-w-md mx-auto mt-1">
                {records.length === 0
                  ? 'Counselling sessions you record will appear here. Use the "New Record" button to add the first session.'
                  : 'Try adjusting the search or status filter.'}
              </p>
            </div>
          )}
        </div>
      </SectionCard>

      {/* Add/Edit Modal */}
      {isFormOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
          onClick={() => !isSaving && setIsFormOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#383838] rounded-xl shadow-2xl w-full max-w-lg overflow-hidden text-[#08215c] dark:text-[#f1f5f9] my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center px-6 py-4 border-b border-[#dbe3ef] dark:border-[#333333] bg-[#f8fafc] dark:bg-[#181818]">
              <div>
                <h2 className="text-base font-bold text-[#08215c] dark:text-[#f1f5f9]">
                  {isEditing ? 'Edit Counselling Record' : 'Record Counselling Session'}
                </h2>
                <p className="text-xs text-[#556987] dark:text-[#94a3b8] mt-0.5">
                  Session details, discussion summary, and follow-up planning
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isSaving && setIsFormOpen(false)}
                className="text-[#94a3b8] hover:text-[#08215c] dark:hover:text-white p-1 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {formError && (
                <div className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3 border border-red-200 dark:border-red-800 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                  <p className="text-xs text-red-700 dark:text-red-300 font-medium">{formError}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                    Student USN
                  </label>
                  <StudentUsnInput
                    value={formData.studentUsn}
                    users={users}
                    placeholder="Enter student USN"
                    onValueChange={(v) => {
                      setFormData(prev => ({ ...prev, studentUsn: v }));
                      applyStudentMatch(matchStudentByUsn(v, users));
                      if (linkedCase) {
                        const linkedUsn = (linkedCase.usn || linkedCase.studentId || '')
                          .trim()
                          .toUpperCase();
                        if (v.trim().toUpperCase() !== linkedUsn) clearCaseLink();
                      }
                    }}
                    onSelect={applyStudentMatch}
                  />
                  <StudentMatchHint student={matchedStudent} />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                    Student Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.studentName}
                    onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                    placeholder="Full name as per college records"
                    className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] bg-white dark:bg-[#252525] outline-none text-[#08215c] dark:text-[#f1f5f9]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                    Counselling Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.counsellingDate}
                    onChange={(e) => setFormData({ ...formData, counsellingDate: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] bg-white dark:bg-[#252525] outline-none text-[#08215c] dark:text-[#f1f5f9]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                    Counsellor
                  </label>
                  <input
                    type="text"
                    value={formData.counsellor}
                    onChange={(e) => setFormData({ ...formData, counsellor: e.target.value })}
                    placeholder="Counsellor name"
                    className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] bg-white dark:bg-[#252525] outline-none text-[#08215c] dark:text-[#f1f5f9]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                  Reason for Counselling <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  placeholder="e.g. Repeated late coming; stress around examinations..."
                  className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] bg-white dark:bg-[#252525] outline-none text-[#08215c] dark:text-[#f1f5f9]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                  Discussion Summary
                </label>
                <textarea
                  rows={3}
                  value={formData.discussionSummary}
                  onChange={(e) => setFormData({ ...formData, discussionSummary: e.target.value })}
                  placeholder="Confidential summary of what was discussed..."
                  className="w-full text-xs p-3 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] bg-white dark:bg-[#252525] outline-none text-[#08215c] dark:text-[#f1f5f9] leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                  Advice Provided
                </label>
                <textarea
                  rows={2}
                  value={formData.advice}
                  onChange={(e) => setFormData({ ...formData, advice: e.target.value })}
                  placeholder="Guidance or recommendations given to the student..."
                  className="w-full text-xs p-3 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] bg-white dark:bg-[#252525] outline-none text-[#08215c] dark:text-[#f1f5f9] leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                    Follow-up Date
                  </label>
                  <input
                    type="date"
                    value={formData.followUpDate}
                    onChange={(e) => setFormData({ ...formData, followUpDate: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] bg-white dark:bg-[#252525] outline-none text-[#08215c] dark:text-[#f1f5f9]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as CounsellingStatus })}
                    className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] bg-white dark:bg-[#252525] outline-none text-[#08215c] dark:text-[#f1f5f9] font-medium"
                  >
                    <option value="ONGOING">Ongoing</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>
              </div>


              <div>
                <label
                  htmlFor="counselling-case-search"
                  className="block text-[11px] font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5"
                >
                  Related Case (optional)
                </label>
                {linkedCase ? (
                  <div className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-[#f8fafc] dark:bg-[#282828]">
                    <span className="min-w-0">
                      <span className="block text-[#08215c] dark:text-[#f5f5f5] font-semibold truncate">
                        #{linkedCase.id} · {linkedCase.categoryName}
                      </span>
                      <span className="block text-[11px] text-[#64748b] dark:text-[#a1a1aa] truncate">
                        {linkedCase.studentName}
                        {linkedCase.usn ? ` · ${linkedCase.usn}` : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={clearCaseLink}
                      aria-label="Remove case link"
                      className="text-[#94a3b8] hover:text-red-600 cursor-pointer text-base leading-none px-1"
                    >
                      ×
                    </button>
                  </div>
                ) : formData.caseId ? (
                  <div className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-[6px] border border-[#fde68a] dark:border-[#78350f] bg-[#fffbeb] dark:bg-[#78350f]/20">
                    <span className="text-[#78350f] dark:text-[#fcd34d]">
                      Linked case #{formData.caseId} is no longer available in this view.
                    </span>
                    <button
                      type="button"
                      onClick={clearCaseLink}
                      className="font-bold text-[#92400e] dark:text-[#fcd34d] hover:underline shrink-0"
                    >
                      Remove link
                    </button>
                  </div>
                ) : (
                  <>
                    <input
                      id="counselling-case-search"
                      type="text"
                      value={caseQuery}
                      onChange={(e) => setCaseQuery(e.target.value)}
                      placeholder="Search cases by student, category, or case ID..."
                      className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] focus:border-[#2563eb] bg-[#f8fafc] dark:bg-[#282828] outline-none text-[#08215c] dark:text-[#f5f5f5]"
                    />
                    {formData.studentUsn.trim() && (
                      <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] mt-1">
                        Showing cases for {formData.studentUsn.trim()}. Clear the USN to search all cases.
                      </p>
                    )}
                    {caseQuery.trim() && (
                      <div className="mt-1 max-h-40 overflow-y-auto rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#1e1e1e]">
                        {matchingCases.length === 0 ? (
                          <p className="px-2.5 py-2 text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
                            No case matches that search.
                          </p>
                        ) : (
                          matchingCases.map(c => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => chooseCase(c)}
                              className="w-full text-left text-xs px-2.5 py-1.5 hover:bg-[#f1f5f9] dark:hover:bg-[#282828] cursor-pointer"
                            >
                              <span className="block font-medium text-[#08215c] dark:text-[#f5f5f5]">
                                #{c.id} · {c.categoryName}
                              </span>
                              <span className="block text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
                                {c.studentName}
                                {c.usn ? ` · ${c.usn}` : ''}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-[#dbe3ef] dark:border-[#333333] flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 text-xs font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] text-[#475569] dark:text-[#d4d4d8] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 text-xs font-bold rounded-[6px] bg-[#08215c] dark:bg-[#333333] text-white hover:bg-[#061845] dark:hover:bg-[#444444] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSaving ? 'Saving...' : isEditing ? 'Save Changes' : 'Record Session'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {recordToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => !isDeleting && setRecordToDelete(null)}
        >
          <div
            className="bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#383838] rounded-xl shadow-2xl w-full max-w-md overflow-hidden text-[#08215c] dark:text-[#f1f5f9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-6 py-4 border-b border-red-100 dark:border-red-950/40 bg-red-50/60 dark:bg-red-950/20">
              <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0" />
              <h2 className="text-base font-bold text-red-900 dark:text-red-200">Delete Counselling Record</h2>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <p>
                Remove the counselling session for{' '}
                <span className="font-bold">{recordToDelete.studentName}</span> on{' '}
                <span className="font-bold">{new Date(recordToDelete.counsellingDate).toLocaleDateString()}</span>?
              </p>
              <p className="text-[#b91c1c] dark:text-[#f87171] font-medium">
                This permanently removes the record from the registry.
              </p>
            </div>
            <div className="px-6 py-4 bg-[#f8fafc] dark:bg-[#181818] border-t border-[#dbe3ef] dark:border-[#333333] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRecordToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] text-[#475569] dark:text-[#d4d4d8] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-bold rounded-[6px] bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-50 text-white transition-colors cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Delete Record'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
