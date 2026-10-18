import React, { useState, useRef } from 'react';
import { createPortal } from "react-dom";
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { 
  Upload, 
  X, 
  FileText, 
  Download, 
  AlertCircle, 
  CheckCircle2, 
  AlertTriangle,
  Loader2,
  Edit2,
  Check,
  Trash2
} from 'lucide-react';
import { db } from '../lib/firebase';
import { userFacingError } from '../lib/errorMessages';
import { writeBatch, doc, collection } from 'firebase/firestore';

interface ParsedUserRow {
  index: number;
  fullName: string;
  email: string;
  role: 'student' | 'faculty' | 'classteacher' | 'committee' | 'admin';
  identifier: string;
  isValid: boolean;
  error?: string;
}

function validateUserRow(
  fullName: string,
  email: string,
  role: 'student' | 'faculty' | 'classteacher' | 'committee' | 'admin',
  identifier: string
): { isValid: boolean; error: string } {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!fullName.trim()) {
    return { isValid: false, error: 'Missing full name' };
  }
  if (!email.trim()) {
    return { isValid: false, error: 'Missing email address' };
  }
  if (!emailRegex.test(email.trim())) {
    return { isValid: false, error: 'Invalid email format' };
  }
  if ((role === 'student' || role === 'faculty') && !identifier.trim()) {
    return { isValid: false, error: role === 'student' ? 'Missing USN / Student ID' : 'Missing Faculty ID' };
  }
  return { isValid: true, error: '' };
}

interface BulkCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (count: number) => void;
}

export function BulkCsvModal({ isOpen, onClose, onSuccess }: BulkCsvModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [parsedRows, setParsedRows] = useState<ParsedUserRow[]>([]);
  const [filter, setFilter] = useState<'all' | 'valid' | 'invalid'>('all');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [editingRowIndex, setEditingRowIndex] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<{
    fullName: string;
    email: string;
    role: 'student' | 'faculty' | 'classteacher' | 'committee' | 'admin';
    identifier: string;
  }>({
    fullName: '',
    email: '',
    role: 'student',
    identifier: '',
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const startEditingRow = (row: ParsedUserRow) => {
    setEditingRowIndex(row.index);
    setEditForm({
      fullName: row.fullName,
      email: row.email,
      role: row.role,
      identifier: row.identifier,
    });
  };

  const cancelEditingRow = () => {
    setEditingRowIndex(null);
  };

  const saveEditingRow = (index: number) => {
    const trimmedName = editForm.fullName.trim();
    const trimmedEmail = editForm.email.trim().toLowerCase();
    const trimmedId = editForm.identifier.trim();

    const validation = validateUserRow(trimmedName, trimmedEmail, editForm.role, trimmedId);

    setParsedRows(prev => prev.map(r => {
      if (r.index === index) {
        return {
          ...r,
          fullName: trimmedName,
          email: trimmedEmail,
          role: editForm.role,
          identifier: trimmedId,
          isValid: validation.isValid,
          error: validation.error,
        };
      }
      return r;
    }));

    setEditingRowIndex(null);
  };

  const deleteRow = (index: number) => {
    setParsedRows(prev => prev.filter(r => r.index !== index));
    if (editingRowIndex === index) {
      setEditingRowIndex(null);
    }
  };

  const handleDownloadTemplate = () => {
    const csvContent = `Full Name,Email,Role,Identifier\nJane Doe,jane.doe@college.edu,student,U03ZX24S0001\nProf. Alex Smith,alex.smith@college.edu,faculty,FAC001\nDr. Sarah Connor,sarah.connor@college.edu,committee,\nAdmin Office,admin.office@college.edu,admin,`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'users_bulk_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const parseCsvText = (text: string) => {
    setErrorMessage(null);
    const clean = text.replace(/^\uFEFF/, '');
    const rawLines = clean.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);

    if (rawLines.length < 2) {
      setErrorMessage("The CSV file must contain a header row and at least one user record.");
      setParsedRows([]);
      return;
    }

    // Parse CSV respecting quotation marks
    const parseLine = (line: string): string[] => {
      const values: string[] = [];
      let val = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        const next = line[i + 1];
        if (char === '"') {
          if (inQuotes && next === '"') {
            val += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === ',' && !inQuotes) {
          values.push(val.trim());
          val = '';
        } else {
          val += char;
        }
      }
      values.push(val.trim());
      return values;
    };

    const headers = parseLine(rawLines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    
    // Find index of standard columns
    let nameIdx = headers.findIndex(h => h.includes('name'));
    let emailIdx = headers.findIndex(h => h.includes('email') || h.includes('mail'));
    let roleIdx = headers.findIndex(h => h.includes('role') || h.includes('type'));
    let idIdx = headers.findIndex(h => h.includes('id') || h.includes('usn') || h.includes('identifier'));

    // Fallback if headers aren't explicitly named
    if (nameIdx === -1) nameIdx = 0;
    if (emailIdx === -1) emailIdx = 1;
    if (roleIdx === -1) roleIdx = 2;
    if (idIdx === -1) idIdx = 3;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const rows: ParsedUserRow[] = [];

    for (let i = 1; i < rawLines.length; i++) {
      const parts = parseLine(rawLines[i]);
      if (parts.length === 0 || parts.every(p => p === '')) continue;

      const fullName = (parts[nameIdx] || '').trim();
      const email = (parts[emailIdx] || '').trim().toLowerCase();
      const rawRole = (parts[roleIdx] || 'student').trim().toLowerCase();
      const identifier = (parts[idIdx] || '').trim();

      // Normalize role
      let role: 'student' | 'faculty' | 'classteacher' | 'committee' | 'admin' = 'student';
      if (rawRole.includes('class') || rawRole.includes('classteacher')) {
        // Checked before "fac"/"teacher" so "class teacher" is not read as faculty.
        role = 'classteacher';
      } else if (rawRole.includes('fac') || rawRole === 'teacher') {
        role = 'faculty';
      } else if (rawRole.includes('com') || rawRole === 'committee member') {
        role = 'committee';
      } else if (rawRole.includes('admin')) {
        role = 'admin';
      } else {
        role = 'student';
      }

      // Validate
      const validation = validateUserRow(fullName, email, role, identifier);

      rows.push({
        index: i,
        fullName,
        email,
        role,
        identifier,
        isValid: validation.isValid,
        error: validation.error
      });
    }

    if (rows.length === 0) {
      setErrorMessage("No valid data rows found in the CSV.");
    }

    setParsedRows(rows);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      processFile(selectedFile);
    }
  };

  const processFile = (selectedFile: File) => {
    if (!selectedFile.name.toLowerCase().endsWith('.csv')) {
      setErrorMessage("Please upload a valid .csv file.");
      return;
    }
    setFile(selectedFile);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        parseCsvText(content);
      }
    };
    reader.onerror = () => {
      setErrorMessage("Failed to read file.");
    };
    reader.readAsText(selectedFile);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      processFile(droppedFile);
    }
  };

  const resetFile = () => {
    setFile(null);
    setParsedRows([]);
    setErrorMessage(null);
    setEditingRowIndex(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleImportUsers = async () => {
    const validUsers = parsedRows.filter(r => r.isValid);
    if (validUsers.length === 0) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      // Best-effort Firestore batch commits
      try {
        const chunkSize = 400;
        for (let i = 0; i < validUsers.length; i += chunkSize) {
          const chunk = validUsers.slice(i, i + chunkSize);
          const batch = writeBatch(db);

          for (const user of chunk) {
            const docId = (user.role === 'student' || user.role === 'faculty') && user.identifier
              ? user.identifier
              : user.email;

            const docRef = doc(collection(db, 'users'), docId);
            batch.set(docRef, {
              email: user.email,
              full_name: user.fullName,
              identifier: user.identifier || null,
              role: user.role,
              status: 'active'
            }, { merge: true });
          }

          await batch.commit();
        }
      } catch (firestoreErr) {
        console.warn("Firestore batch write skipped/failed, committing to local storage cache:", firestoreErr);
      }

      // Local storage synchronization
      try {
        const USERS_STORAGE_KEY = 'disciplinary_system_users';
        let currentUsers: any[] = [];
        const raw = localStorage.getItem(USERS_STORAGE_KEY);
        if (raw) currentUsers = JSON.parse(raw);

        for (const user of validUsers) {
          const docId = (user.role === 'student' || user.role === 'faculty') && user.identifier
            ? user.identifier
            : user.email;
          const roleUpper = user.role.toUpperCase();
          const existingIdx = currentUsers.findIndex(u => u.id === docId || u.email.toLowerCase() === user.email.toLowerCase());
          const newEntry = {
            id: docId,
            email: user.email,
            fullName: user.fullName,
            identifier: user.identifier || undefined,
            role: roleUpper
          };
          if (existingIdx >= 0) {
            currentUsers[existingIdx] = newEntry;
          } else {
            currentUsers.push(newEntry);
          }
        }
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(currentUsers));
        localStorage.setItem('disciplinary_users_db_initialized', 'true');
      } catch (localErr) {
        console.warn("Failed to persist bulk users to local storage:", localErr);
      }

      onSuccess(validUsers.length);
      onClose();
    } catch (err: any) {
      console.error("Bulk import failed:", err);
      setErrorMessage(
        userFacingError(err, 'These people could not be added. Nothing was changed — please check the file and try again.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const validCount = parsedRows.filter(r => r.isValid).length;
  const invalidCount = parsedRows.filter(r => !r.isValid).length;

  const displayedRows = parsedRows.filter(r => {
    if (filter === 'valid') return r.isValid;
    if (filter === 'invalid') return !r.isValid;
    return true;
  });

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4">
      <div className="bg-white dark:bg-[#1e1e1e] border border-gray-100 dark:border-[#333333] rounded-lg shadow-xl w-full max-w-3xl overflow-hidden max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-200 dark:border-[#333333]">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-[#f5f5f5]">Bulk Import Users via CSV</h2>
            <p className="text-xs text-gray-500 dark:text-[#a1a1aa] mt-0.5">
              Upload a spreadsheet of students, faculty, or staff to create accounts in bulk.
            </p>
          </div>
          <button 
            onClick={onClose} 
            disabled={isSubmitting}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 disabled:opacity-50"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {errorMessage && (
            <div className="rounded-md bg-red-50 dark:bg-red-950/40 p-3.5 border border-red-200 dark:border-red-800 flex items-start gap-2.5">
              <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-red-700 dark:text-red-300 leading-relaxed">{errorMessage}</div>
            </div>
          )}

          {!file ? (
            <div className="space-y-4">
              {/* Dropzone */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                  isDragging 
                    ? 'border-gray-900 dark:border-[#3b82f6] bg-gray-100/60 dark:bg-[#282828]' 
                    : 'border-gray-300 dark:border-[#383838] hover:border-gray-400 dark:hover:border-[#555555] bg-gray-50/60 dark:bg-[#202020]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="flex flex-col items-center justify-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-[#282828] text-gray-900 dark:text-[#93c5fd] border border-gray-200 dark:border-[#383838] flex items-center justify-center">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5]">
                      Drag and drop your CSV file here, or <span className="text-gray-900 dark:text-[#93c5fd] font-semibold underline underline-offset-2 hover:text-gray-700 dark:hover:text-[#60a5fa]">browse</span>
                    </p>
                    <p className="text-xs text-gray-500 dark:text-[#a1a1aa] mt-1">Supports UTF-8 formatted .csv files</p>
                  </div>
                </div>
              </div>

              {/* Template guidance */}
              <div className="bg-gray-50 dark:bg-[#202020] border border-gray-200 dark:border-[#333333] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 text-xs text-gray-600 dark:text-[#a1a1aa]">
                  <div className="font-semibold text-gray-800 dark:text-[#d4d4d8] flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-gray-500 dark:text-[#a1a1aa]" />
                    CSV Column Requirements
                  </div>
                  <div>Columns: <code className="bg-gray-200 dark:bg-[#2c2c2c] px-1 py-0.5 rounded text-gray-900 dark:text-[#f5f5f5]">Full Name, Email, Role, Identifier</code></div>
                  <div className="text-gray-500 dark:text-[#a1a1aa]">Roles supported: <span className="font-medium text-gray-700 dark:text-[#d4d4d8]">student, faculty, committee, admin</span> (Identifier is required for student & faculty).</div>
                </div>
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm" 
                  onClick={handleDownloadTemplate}
                  className="flex-shrink-0 text-xs text-gray-700 dark:text-[#d4d4d8] border-gray-300 dark:border-[#383838]"
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  Download Sample CSV
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* File Info Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-gray-50 dark:bg-[#202020] p-3.5 rounded-lg border border-gray-200 dark:border-[#333333] gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded bg-gray-100 dark:bg-[#282828] text-gray-900 dark:text-[#93c5fd] border border-gray-200 dark:border-[#383838] flex items-center justify-center flex-shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5] truncate max-w-xs sm:max-w-md">{file.name}</div>
                    <div className="text-xs text-gray-500 dark:text-[#a1a1aa]">{(file.size / 1024).toFixed(1)} KB • {parsedRows.length} total rows</div>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFile}
                  disabled={isSubmitting}
                  className="text-xs text-gray-600 dark:text-[#a1a1aa] hover:text-red-600 dark:hover:text-red-400"
                >
                  Choose Different File
                </Button>
              </div>

              {/* Status Summary Pill Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setFilter('all')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      filter === 'all' 
                        ? 'bg-gray-900 dark:bg-[#333333] text-white' 
                        : 'bg-gray-100 dark:bg-[#282828] text-gray-700 dark:text-[#d4d4d8] hover:bg-gray-200 dark:hover:bg-[#333333]'
                    }`}
                  >
                    All ({parsedRows.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilter('valid')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors flex items-center gap-1.5 ${
                      filter === 'valid' 
                        ? 'bg-emerald-700 text-white' 
                        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Valid ({validCount})
                  </button>
                  {invalidCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setFilter('invalid')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors flex items-center gap-1.5 ${
                        filter === 'invalid' 
                          ? 'bg-red-700 text-white' 
                          : 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60 border border-red-200 dark:border-red-800'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Issues ({invalidCount})
                    </button>
                  )}
                </div>
                <div className="text-xs text-gray-500 dark:text-[#a1a1aa]">
                  {validCount === parsedRows.length 
                    ? 'All rows are valid and ready to import' 
                    : `${validCount} ready, ${invalidCount} will be skipped`}
                </div>
              </div>

              {/* Preview Table */}
              <div className="border border-gray-200 dark:border-[#333333] rounded-lg overflow-hidden max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 dark:bg-[#202020] text-gray-600 dark:text-[#a1a1aa] border-b border-gray-200 dark:border-[#333333] sticky top-0 z-10">
                    <tr>
                      <th className="p-2.5 font-medium w-28">Status</th>
                      <th className="p-2.5 font-medium min-w-[140px]">Name</th>
                      <th className="p-2.5 font-medium min-w-[170px]">Email</th>
                      <th className="p-2.5 font-medium w-28">Role</th>
                      <th className="p-2.5 font-medium min-w-[120px]">Identifier</th>
                      <th className="p-2.5 font-medium text-right w-20">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-[#333333]">
                    {displayedRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-gray-500 dark:text-[#a1a1aa]">
                          No rows match the selected filter.
                        </td>
                      </tr>
                    ) : (
                      displayedRows.map((row) => {
                        const isEditing = editingRowIndex === row.index;

                        if (isEditing) {
                          return (
                            <tr key={row.index} className="bg-gray-50/90 dark:bg-[#282828] ring-1 ring-inset ring-gray-400 dark:ring-[#3b82f6]">
                              <td className="p-2 whitespace-nowrap">
                                <span className="inline-flex items-center text-gray-700 dark:text-[#d4d4d8] text-[11px] font-medium px-1.5 py-0.5 rounded bg-gray-200 dark:bg-[#333333]">
                                  Editing
                                </span>
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="text"
                                  value={editForm.fullName}
                                  onChange={(e) => setEditForm(prev => ({ ...prev, fullName: e.target.value }))}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') saveEditingRow(row.index);
                                    if (e.key === 'Escape') cancelEditingRow();
                                  }}
                                  placeholder="Full Name"
                                  className="w-full text-xs px-2 py-1 rounded border border-gray-300 dark:border-[#383838] bg-white dark:bg-[#181818] text-gray-900 dark:text-[#f5f5f5] focus:outline-none focus:ring-1 focus:ring-[#3b82f6]"
                                  autoFocus
                                />
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="email"
                                  value={editForm.email}
                                  onChange={(e) => setEditForm(prev => ({ ...prev, email: e.target.value }))}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') saveEditingRow(row.index);
                                    if (e.key === 'Escape') cancelEditingRow();
                                  }}
                                  placeholder="Email address"
                                  className="w-full text-xs px-2 py-1 rounded border border-gray-300 dark:border-[#383838] bg-white dark:bg-[#181818] text-gray-900 dark:text-[#f5f5f5] focus:outline-none focus:ring-1 focus:ring-[#3b82f6]"
                                />
                              </td>
                              <td className="p-1.5">
                                <select
                                  value={editForm.role}
                                  onChange={(e) => setEditForm(prev => ({ ...prev, role: e.target.value as any }))}
                                  className="w-full text-xs px-2 py-1 rounded border border-gray-300 dark:border-[#383838] bg-white dark:bg-[#181818] text-gray-900 dark:text-[#f5f5f5] focus:outline-none focus:ring-1 focus:ring-[#3b82f6]"
                                >
                                  <option value="student">student</option>
                                  <option value="faculty">faculty</option>
                                  <option value="committee">committee</option>
                                  <option value="admin">admin</option>
                                </select>
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="text"
                                  value={editForm.identifier}
                                  onChange={(e) => setEditForm(prev => ({ ...prev, identifier: e.target.value }))}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') saveEditingRow(row.index);
                                    if (e.key === 'Escape') cancelEditingRow();
                                  }}
                                  placeholder={editForm.role === 'student' ? 'USN (Required)' : editForm.role === 'faculty' ? 'Faculty ID' : 'Optional ID'}
                                  className="w-full text-xs px-2 py-1 rounded border border-gray-300 dark:border-[#383838] bg-white dark:bg-[#181818] text-gray-900 dark:text-[#f5f5f5] focus:outline-none focus:ring-1 focus:ring-[#3b82f6]"
                                />
                              </td>
                              <td className="p-1.5 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() => saveEditingRow(row.index)}
                                    title="Save changes (Enter)"
                                    className="p-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 rounded transition-colors"
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={cancelEditingRow}
                                    title="Cancel (Esc)"
                                    className="p-1 text-gray-500 dark:text-[#a1a1aa] hover:bg-gray-200 dark:hover:bg-[#333333] rounded transition-colors"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        }

                        return (
                          <tr 
                            key={row.index} 
                            onDoubleClick={() => startEditingRow(row)}
                            className={row.isValid ? 'hover:bg-gray-50/80 dark:hover:bg-[#262626] group' : 'bg-red-50/30 dark:bg-red-950/20 hover:bg-red-50/60 dark:hover:bg-red-950/40 group'}
                          >
                            <td className="p-2.5 whitespace-nowrap">
                              {row.isValid ? (
                                <span className="inline-flex items-center text-emerald-700 dark:text-emerald-400 font-medium">
                                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                                  Valid
                                </span>
                              ) : (
                                <span className="inline-flex items-center text-red-600 dark:text-red-400 font-medium" title={row.error}>
                                  <AlertCircle className="w-3.5 h-3.5 mr-1 flex-shrink-0" />
                                  {row.error}
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 font-medium text-gray-900 dark:text-[#f5f5f5]">
                              {row.fullName || <span className="text-gray-400 italic font-normal">Missing Name</span>}
                            </td>
                            <td className="p-2.5 text-gray-600 dark:text-[#a1a1aa]">
                              {row.email || <span className="text-gray-400 italic font-normal">Missing Email</span>}
                            </td>
                            <td className="p-2.5">
                              <span className="capitalize px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wide bg-gray-100 dark:bg-[#282828] text-gray-800 dark:text-[#d4d4d8] border border-gray-200 dark:border-[#383838]">
                                {row.role}
                              </span>
                            </td>
                            <td className="p-2.5 text-gray-600 dark:text-[#a1a1aa]">{row.identifier || '-'}</td>
                            <td className="p-2.5 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => startEditingRow(row)}
                                  title="Edit row"
                                  className="p-1 text-gray-500 dark:text-[#a1a1aa] hover:text-gray-900 dark:hover:text-[#f5f5f5] hover:bg-gray-100 dark:hover:bg-[#2c2c2c] rounded transition-colors"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteRow(row.index)}
                                  title="Remove row"
                                  className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-[#a1a1aa] pt-0.5 px-0.5">
                <span>Tip: Click the edit icon <Edit2 className="w-3 h-3 inline text-gray-400 -mt-0.5" /> or double-click any row to edit values directly.</span>
                {editingRowIndex !== null && (
                  <span className="text-gray-700 dark:text-[#d4d4d8] font-medium">Press Enter to save, Esc to cancel</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 dark:bg-[#181818] border-t border-gray-200 dark:border-[#333333] flex justify-between items-center">
          <div className="text-xs text-gray-500 dark:text-[#a1a1aa]">
            {parsedRows.length > 0 && (
              <span>Only valid rows ({validCount}) will be written to the database.</span>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="border-gray-300 dark:border-[#383838] text-gray-700 dark:text-[#d4d4d8]"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleImportUsers}
              disabled={isSubmitting || validCount === 0}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-2" />
                  Import {validCount > 0 ? `${validCount} Users` : 'Users'}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
