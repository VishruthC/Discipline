import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  SectionCard,
  StatusBadge,
  ViolationBadge,
  MetadataItem,
  EvidenceCard,
} from './DesignSystem';
import {
  X,
  Scale,
  MapPin,
  User,
  UserCheck,
  GraduationCap,
  Building,
  FileText,
  ShieldAlert,
  Clock,
  ExternalLink,
  Calendar
} from 'lucide-react';
import { Case } from '../../types';

/**
 * Shared case details dialog. Read-only institutional record view:
 * metadata, incident narrative, evidence, student response, decision.
 * Used by dashboards/queues across roles.
 */
export const CaseDetailsModal: React.FC<{ caseData: Case; onClose: () => void }> = ({ caseData, onClose }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [previewEvidenceItem, setPreviewEvidenceItem] = useState<{ url: string; name: string } | null>(null);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewEvidenceItem) setPreviewEvidenceItem(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewEvidenceItem, onClose]);

  const getStatusVariant = (status: string) =>
    status === 'RESOLVED'
      ? 'verified'
      : status === 'STUDENT_RESPONSE_SUBMITTED' || status === 'COMMITTEE_REVIEW'
      ? 'urgent'
      : status === 'REJECTED' || status === 'WITHDRAWN'
      ? 'neutral'
      : 'watchlist';

  // Roles with a dedicated full-review page; monitors view the record only
  const canOpenFullReview = user?.role === 'STUDENT' || user?.role === 'FACULTY' || user?.role === 'HOD' || user?.role === 'COMMITTEE' || user?.role === 'ADMIN';

  const handleNavigateToFullReview = (c: Case) => {
    const encodedId = encodeURIComponent(c.id);
    if (user?.role === 'STUDENT') navigate(`/student/cases/${encodedId}`);
    else if (user?.role === 'FACULTY') navigate(`/faculty/reports/${encodedId}`);
    else if (user?.role === 'HOD') navigate(`/hod/review/${encodedId}`);
    else navigate(`/committee/queue/${encodedId}`);
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
        onClick={onClose}
      >
        <div
          className="bg-white dark:bg-[#181818] border border-[#dbe3ef] dark:border-[#383838] rounded-[8px] shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden text-[#08215c] dark:text-[#f1f5f9]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[6px] bg-[#08215c] text-white flex items-center justify-center font-bold text-xs">
                {caseData.studentName
                  ? caseData.studentName.split(' ').map((n) => n[0]).slice(0, 2).join('')
                  : 'ST'}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-[#08215c] dark:text-[#f1f5f9]">
                    Case Details - #{caseData.id}
                  </h2>
                  <StatusBadge variant={getStatusVariant(caseData.status)}>
                    {caseData.status.replace(/_/g, ' ')}
                  </StatusBadge>
                </div>
                <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] font-medium">
                  Reported on {caseData.createdAt ? new Date(caseData.createdAt).toLocaleString() : 'Recent'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-[6px] text-[#64748b] hover:text-[#08215c] dark:text-[#a1a1aa] dark:hover:text-white hover:bg-[#e2e8f0] dark:hover:bg-[#2e2e2e] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto space-y-6 text-xs leading-relaxed">
            {/* Top Details Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#f8fafc] dark:bg-[#282828] p-4 rounded-[6px] border border-[#e2e8f0] dark:border-[#383838]">
              <MetadataItem
                icon={User}
                label="Student"
                value={caseData.studentName}
              />
              <MetadataItem
                icon={GraduationCap}
                label="USN"
                value={caseData.usn || caseData.studentId || 'N/A'}
              />
              <MetadataItem
                icon={Building}
                label="Department & Semester"
                value={`${caseData.department || 'N/A'} - ${caseData.semester || 'N/A'}`}
              />
              <MetadataItem
                icon={UserCheck}
                label="Reported By"
                value={caseData.reporterName || 'Faculty'}
              />
            </div>

            {/* Hearing Schedule Info if present */}
            {caseData.hearingScheduled && (
              <div className="p-3.5 rounded-[6px] bg-[#fff1e7] dark:bg-[#381c0d]/30 border border-[#fed7aa] dark:border-[#7c2d12] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <Scale className="w-4 h-4 text-[#f47b32] shrink-0" />
                  <div>
                    <span className="font-bold text-[#08215c] dark:text-[#fed7aa]">Scheduled Hearing Session:</span>{' '}
                    <span className="text-[#334155] dark:text-[#cbd5e1]">{caseData.hearingScheduled}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-semibold text-[#f47b32]">
                  <span>Room: {caseData.hearingRoom}</span>
                </div>
              </div>
            )}

            {/* Classification, Date & Time, Location */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-[6px] border border-[#e2e8f0] dark:border-[#383838] bg-white dark:bg-[#181818] space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] dark:text-[#94a3b8]">
                  Violation Type
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <ViolationBadge
                    label={caseData.violationClass || caseData.categoryName}
                    tone={caseData.violationTone || (caseData.severity === 'CRITICAL' ? 'red' : 'blue')}
                  />
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded border border-[#e2e8f0] dark:border-[#383838] bg-[#f8fafc] dark:bg-[#202020] text-[#08215c] dark:text-[#93c5fd]">
                    {caseData.severity} SEVERITY
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-[6px] border border-[#e2e8f0] dark:border-[#383838] bg-white dark:bg-[#181818] space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] dark:text-[#94a3b8]">
                  When & Where
                </span>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#08215c] dark:text-[#f1f5f9]">
                  <Calendar className="w-3.5 h-3.5 text-[#2563eb] shrink-0" />
                  <span>
                    {caseData.incidentDate ? new Date(caseData.incidentDate).toLocaleDateString() : 'N/A'}
                    {caseData.incidentTime ? ` • ${caseData.incidentTime}` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#08215c] dark:text-[#f1f5f9]">
                  <MapPin className="w-3.5 h-3.5 text-[#2563eb] shrink-0" />
                  <span>{caseData.locationDetail || caseData.location || 'Campus'}</span>
                </div>
              </div>
            </div>

            {/* Incident Narrative */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#08215c] dark:text-[#f1f5f9] flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-[#2563eb]" />
                <span>Incident Description</span>
              </h3>
              <div className="p-4 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#2a2a2a] text-[#334155] dark:text-[#cbd5e1] leading-relaxed whitespace-pre-wrap text-[11px]">
                {caseData.description || 'No description provided.'}
              </div>
            </div>

            {/* Witness */}
            {caseData.witness && (
              <div className="flex items-center gap-2.5 p-3 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#2e2e2e] text-xs">
                <UserCheck className="w-4 h-4 text-[#2563eb] shrink-0" />
                <div>
                  <span className="font-bold text-[#08215c] dark:text-[#f1f5f9] uppercase text-[10px] tracking-wider block">Witness</span>
                  <span className="text-[#334155] dark:text-[#cbd5e1]">{caseData.witness}</span>
                </div>
              </div>
            )}

            {/* Report Remarks */}
            {caseData.remarks && (
              <div className="p-3 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-[#e2e8f0] dark:border-[#2e2e2e] text-xs">
                <span className="font-bold text-[#08215c] dark:text-[#f1f5f9] uppercase text-[10px] tracking-wider block mb-0.5">Report Remarks</span>
                <span className="text-[#334155] dark:text-[#cbd5e1]">{caseData.remarks}</span>
              </div>
            )}

            {/* Evidence Items */}
            {caseData.evidence && caseData.evidence.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#08215c] dark:text-[#f1f5f9] flex items-center gap-2">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#2563eb]" />
                  <span>Attached Evidence ({caseData.evidence.length})</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {caseData.evidence.map((ev) => (
                    <EvidenceCard
                      key={ev.id}
                      fileName={ev.fileName || 'Evidence-Image.jpg'}
                      thumbnailUrl={ev.fileUrl}
                      verified={Boolean(ev.fileUrl)}
                      onView={ev.fileUrl ? () => setPreviewEvidenceItem({ url: ev.fileUrl, name: ev.fileName || 'Evidence' }) : undefined}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Student Response Section */}
            {caseData.studentResponse ? (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#08215c] dark:text-[#f1f5f9] flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-[#087a69]" />
                  <span>Student's Explanation</span>
                </h3>
                <div className="p-4 rounded-[6px] bg-[#edfdf7]/40 dark:bg-[#064e3b]/20 border border-[#bbf7d0] dark:border-[#065f46] text-[#065f46] dark:text-[#a7f3d0]">
                  <p className="font-semibold text-xs leading-relaxed">
                    "{caseData.studentResponse.explanation}"
                  </p>
                  <p className="text-[10px] text-[#087a69] dark:text-[#34d399] mt-2 font-medium">
                    Submitted on {caseData.studentResponse.submittedAt ? new Date(caseData.studentResponse.submittedAt).toLocaleString() : 'Recorded'}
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
            {caseData.disciplinaryAction && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#08215c] dark:text-[#f1f5f9] flex items-center gap-2">
                  <Scale className="w-3.5 h-3.5 text-[#08215c] dark:text-[#93c5fd]" />
                  <span>Action Taken & Decision</span>
                </h3>
                <div className="p-4 rounded-[6px] bg-[#eff6ff] dark:bg-[#282828]/40 border border-[#bfdbfe] dark:border-[#383838] text-[#1e40af] dark:text-[#93c5fd] space-y-1">
                  <p className="font-bold text-xs">{caseData.disciplinaryAction.actionTypeName}</p>
                  <p className="text-xs leading-relaxed text-[#1e3a8a] dark:text-[#cbd5e1]">{caseData.disciplinaryAction.remarks}</p>
                  {caseData.disciplinaryAction.deadline && (
                    <p className="text-[11px] font-semibold">
                      Deadline: {new Date(caseData.disciplinaryAction.deadline).toLocaleDateString()}
                      {caseData.status !== 'RESOLVED' && new Date(caseData.disciplinaryAction.deadline) < new Date() && (
                        <span className="ml-2 text-[#dc2626]">• OVERDUE</span>
                      )}
                    </p>
                  )}
                  <p className="text-[10px] text-[#3b82f6] dark:text-[#60a5fa] font-medium pt-1">
                    Assigned by {caseData.disciplinaryAction.assignedBy} &middot; {caseData.disciplinaryAction.createdAt ? new Date(caseData.disciplinaryAction.createdAt).toLocaleDateString() : 'Recorded'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-6 py-3.5 border-t border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] text-[#475569] dark:text-[#d4d4d8] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] transition-colors cursor-pointer"
            >
              Close
            </button>

            {canOpenFullReview && (
              <button
                type="button"
                onClick={() => {
                  const target = caseData;
                  onClose();
                  handleNavigateToFullReview(target);
                }}
                className="px-4 py-2 text-xs font-bold rounded-[6px] bg-[#08215c] dark:bg-[#333333] text-white hover:bg-[#061845] dark:hover:bg-[#444444] transition-colors flex items-center gap-2 cursor-pointer"
              >
                <span>Open Full Review</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Evidence Preview */}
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
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
            <div className="flex items-center justify-between px-5 py-3 border-t border-[#e2e8f0] dark:border-[#2a2a2a] bg-[#f8fafc] dark:bg-[#202020] text-xs">
              <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Evidence Record</span>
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
    </>
  );
};
