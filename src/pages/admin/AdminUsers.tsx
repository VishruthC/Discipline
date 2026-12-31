import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Badge } from '../../components/ui/badge';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import { useUsers } from '../../hooks/useData';
import { Search, Plus, Trash2, Edit2, X, AlertCircle, CheckCircle2, Upload, UserPlus, Download } from 'lucide-react';
import { buildUsersCsv, countExportable } from '../../lib/userExport';
import { datedFilename, downloadCsv } from '../../lib/csv';
import { logError, userFacingError } from '../../lib/errorMessages';
import { UserRole, User } from '../../types';
import { api } from '../../lib/api';
import { BulkCsvModal } from '../../components/BulkCsvModal';
import { DashboardSkeleton } from '../../components/institutional/DashboardSkeleton';

const getRoleBadge = (role: UserRole | string) => {
  const r = (role || 'STUDENT').toUpperCase();
  switch (r) {
    case 'ADMIN':
      return <Badge variant="destructive">Admin</Badge>;
    case 'PRINCIPAL':
      return <Badge variant="destructive">Principal</Badge>;
    case 'COMMITTEE':
      return <Badge variant="warning">Committee</Badge>;
    case 'HOD':
      return <Badge variant="warning">HOD</Badge>;
    case 'FACULTY':
      return <Badge variant="info">Faculty</Badge>;
    case 'CLASS_TEACHER':
      return <Badge variant="info">Class Teacher</Badge>;
    case 'COUNSELLOR':
      return <Badge variant="info">Counsellor</Badge>;
    case 'STUDENT':
      return <Badge variant="secondary">Student</Badge>;
    default:
      return <Badge>{role}</Badge>;
  }
};

// Modal portal container - renders modals at document body level.
// Defined at MODULE scope on purpose: a component defined inside the render
// body gets a new function identity on every render, so React would unmount
// and remount the entire modal on each keystroke — losing input focus and
// replaying the entrance animation.
const ModalPortal = ({ isOpen, children }: { isOpen: boolean; children: React.ReactNode }) => {
  if (!isOpen) return null;
  return createPortal(children, document.body);
};

export default function AdminUsers() {
  const { users, loading, refresh, error } = useUsers();
  const [searchTerm, setSearchTerm] = useState('');
  const [roleTab, setRoleTab] = useState<'ALL' | 'STUDENT' | 'FACULTY' | 'COMMITTEE' | 'ADMIN'>('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    id: '', // Used for edits
    identifier: '',
    fullName: '',
    email: '',
    role: 'STUDENT' as UserRole,
    section: '',
    classTeacher: '',
    contact: '',
    parentName: '',
    parentContact: '',
    status: 'ACTIVE'
  });

  if (loading) {
    return <DashboardSkeleton />;
  }

  const filteredUsers = users.filter(u => {
    const normRole = (u.role || 'STUDENT').toUpperCase();
    if (roleTab !== 'ALL' && normRole !== roleTab) {
      return false;
    }
    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    return (
      (u.fullName && u.fullName.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q)) ||
      (u.identifier && u.identifier.toLowerCase().includes(q)) ||
      normRole.toLowerCase().includes(q)
    );
  });

  // Exports exactly the rows currently on screen — the role tab and the search
  // box narrow the file as well as the table, so the download and what the
  // administrator is looking at can never disagree.
  const handleExportCsv = () => {
    const rows = filteredUsers;
    const count = countExportable(rows);

    if (count === 0) {
      setActionNotice({
        type: 'error',
        message: 'There is nothing to export. Clear the search or choose a different role filter first.',
      });
      return;
    }

    try {
      const result = downloadCsv(datedFilename('users_directory'), buildUsersCsv(rows));
      if (!result.ok) {
        setActionNotice({ type: 'error', message: result.message });
        return;
      }

      const filtered = roleTab !== 'ALL' || searchTerm.trim() !== '';
      setActionNotice({
        type: 'success',
        message: `Exported ${count} account${count === 1 ? '' : 's'}${filtered ? ' matching the current filters' : ''}.`,
      });
    } catch (err) {
      logError('User directory export failed', err);
      setActionNotice({
        type: 'error',
        message: userFacingError(err, 'The export could not be generated. Please try again.'),
      });
    }
  };

  const openAddModal = () => {
    setFormData({ id: '', identifier: '', fullName: '', email: '', role: 'STUDENT', section: '', classTeacher: '', contact: '', parentName: '', parentContact: '', status: 'ACTIVE' });
    setFormError(null);
    setIsAddModalOpen(true);
  };

  const openEditModal = (user: User) => {
    setFormData({
      id: user.id,
      identifier: user.identifier || '',
      fullName: user.fullName || '',
      email: user.email || '',
      role: ((user.role || 'STUDENT').toUpperCase() as UserRole),
      section: user.section || '',
      classTeacher: user.classTeacher || '',
      contact: user.contact || '',
      parentName: user.parentName || '',
      parentContact: user.parentContact || '',
      status: user.status || 'ACTIVE'
    });
    setFormError(null);
    setIsEditModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    
    const trimmedName = formData.fullName.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedId = formData.identifier.trim();
    const roleUpper = formData.role.toUpperCase() as UserRole;
    const needsIdentifier = roleUpper === 'STUDENT' || roleUpper === 'FACULTY';

    if (!trimmedName) {
      setFormError("Full name is required.");
      return;
    }

    if (!trimmedEmail) {
      setFormError("Email address is required.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setFormError("Please enter a valid institutional email address.");
      return;
    }

    if (needsIdentifier && !trimmedId) {
      setFormError(roleUpper === 'STUDENT' ? "USN / Student ID is required." : "Faculty ID is required.");
      return;
    }
    
    setIsSaving(true);
    try {
      if (isEditModalOpen && formData.id) {
        // Update existing user
        await api.updateUser(formData.id, {
          email: trimmedEmail,
          fullName: trimmedName,
          identifier: trimmedId || undefined,
          role: roleUpper,
          section: formData.section,
          classTeacher: formData.classTeacher,
          contact: formData.contact,
          parentName: formData.parentName,
          parentContact: formData.parentContact,
          status: formData.status as User['status']
        });
        // A role change reaches the person only once their account access is
        // re-issued. Say so here, rather than letting them keep the old role
        // and wonder why their screens are wrong.
        const previousRole = users.find((u) => u.id === formData.id)?.role;
        const roleChanged = Boolean(previousRole) && previousRole !== roleUpper;
        setActionNotice({
          type: 'success',
          message: roleChanged
            ? `User "${trimmedName}" updated. The new role applies once their account access is re-issued — until then they keep their previous role.`
            : `User "${trimmedName}" updated successfully.`,
        });
        setIsEditModalOpen(false);
      } else {
        // Add new user
        await api.createUser({
          email: trimmedEmail,
          fullName: trimmedName,
          identifier: trimmedId || undefined,
          role: roleUpper,
          section: formData.section,
          classTeacher: formData.classTeacher,
          contact: formData.contact,
          parentName: formData.parentName,
          parentContact: formData.parentContact,
          status: formData.status as User['status']
        });
        setActionNotice({ type: 'success', message: `User "${trimmedName}" added successfully to the registry.` });
        setIsAddModalOpen(false);
      }
      refresh();
    } catch (err: any) {
      console.error("Error saving user:", err);
      setFormError(userFacingError(err, 'This person could not be added. Please check the details and try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;

    setIsDeleting(true);
    const target = userToDelete;

    // Optimistic UI update: remove user from view immediately
    const previousUsers = [...users];
    refresh(users.filter(u => u.id !== target.id), false);

    try {
      await api.deleteUser(target.id);
      setUserToDelete(null);
      setActionNotice({ type: 'success', message: `User "${target.fullName}" was successfully deleted.` });
      refresh();
    } catch (err: any) {
      console.error("Error deleting user:", err);
      refresh(previousUsers, false);
      setActionNotice({
        type: 'error',
        message: userFacingError(err, 'This person could not be removed. Please try again.')
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl relative animate-slide-up">
      {/* Page Header */}
      <div className="border-b border-[#dbe3ef] dark:border-[#333333] pb-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#08215c] dark:text-[#f1f5f9]">
            Students & Users Directory
          </h1>
          <p className="text-sm text-[#556987] dark:text-[#94a3b8] mt-1">
            Maintain authorized access rosters, USN identifiers, and departmental credentials.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => setIsCsvModalOpen(true)}
            className="border-[#dbe3ef] dark:border-[#333333] text-[#08215c] dark:text-[#cbd5e1] hover:bg-gray-50 dark:hover:bg-[#282828]"
          >
            <Upload className="w-4 h-4 mr-2 text-[#556987] dark:text-[#94a3b8]" />
            Import CSV
          </Button>
          <Button
            variant="outline"
            onClick={handleExportCsv}
            disabled={countExportable(filteredUsers) === 0}
            title={countExportable(filteredUsers) === 0 ? 'No accounts match the current filters' : undefined}
            className="border-[#dbe3ef] dark:border-[#333333] text-[#08215c] dark:text-[#cbd5e1] hover:bg-gray-50 dark:hover:bg-[#282828] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4 mr-2 text-[#556987] dark:text-[#94a3b8]" />
            Export CSV
          </Button>
          <Button 
            onClick={openAddModal}
            className="bg-[#0b2568] text-white hover:bg-[#071947] dark:bg-[#ffffff] dark:text-[#2A2A2A] dark:hover:bg-gray-200 border border-transparent font-semibold shadow-xs"
          >
            <UserPlus className="w-4 h-4 mr-2" />
            Add User
          </Button>
        </div>
      </div>

      {/* Action Notification */}
      {actionNotice && (
        <div className={`rounded-lg p-4 border flex justify-between items-center ${
          actionNotice.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200' 
            : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
        }`}>
          <div className="flex items-center gap-2.5">
            {actionNotice.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0" />
            )}
            <p className="text-sm font-medium">{actionNotice.message}</p>
          </div>
          <button 
            type="button"
            onClick={() => setActionNotice(null)} 
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 ml-4 p-1"
            aria-label="Dismiss notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Database Warning if any */}
      {error && (
        <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 p-4 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-800 dark:text-amber-200">
            <span className="font-semibold">Local Storage Synchronization:</span> Database cloud connection returned a notice; registry actions are currently being persisted to your local institutional cache.
          </div>
        </div>
      )}

      {/* Search Bar & Role Filter Tabs */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#556987] dark:text-[#94a3b8]" />
          <Input 
            placeholder="Search by name, email, or USN..." 
            className="pl-9 w-full bg-white dark:bg-[#1e1e1e] border-[#dbe3ef] dark:border-[#333333] text-sm" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 bg-[#f1f5f9] dark:bg-[#252525] p-1 rounded-lg border border-[#dbe3ef] dark:border-[#333333] overflow-x-auto text-xs font-medium">
          {(['ALL', 'STUDENT', 'FACULTY', 'COMMITTEE', 'ADMIN'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRoleTab(tab)}
              className={`px-3 py-1.5 rounded-[6px] transition-all whitespace-nowrap ${
                roleTab === tab
                  ? 'bg-white dark:bg-[#181818] text-[#08215c] dark:text-[#f1f5f9] font-bold shadow-xs'
                  : 'text-[#556987] dark:text-[#a1a1aa] hover:text-[#08215c] dark:hover:text-white'
              }`}
            >
              {tab === 'ALL' ? 'All Roles' : tab.charAt(0) + tab.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="border border-[#dbe3ef] dark:border-[#333333] rounded-lg bg-white dark:bg-[#1e1e1e] overflow-hidden shadow-xs">
        <Table>
          <TableHeader>
            <TableRow className="bg-[#f8fafc] dark:bg-[#181818] hover:bg-[#f8fafc] dark:hover:bg-[#181818] border-b-[#dbe3ef] dark:border-b-[#333333]">
              <TableHead className="font-bold text-[#08215c] dark:text-[#f1f5f9] text-xs uppercase tracking-wider">Identifier / USN</TableHead>
              <TableHead className="font-bold text-[#08215c] dark:text-[#f1f5f9] text-xs uppercase tracking-wider">Full Name</TableHead>
              <TableHead className="font-bold text-[#08215c] dark:text-[#f1f5f9] text-xs uppercase tracking-wider">Email Address</TableHead>
              <TableHead className="font-bold text-[#08215c] dark:text-[#f1f5f9] text-xs uppercase tracking-wider">Role</TableHead>
              <TableHead className="font-bold text-[#08215c] dark:text-[#f1f5f9] text-xs uppercase tracking-wider text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUsers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-[#556987] dark:text-[#94a3b8] text-sm">
                  {searchTerm || roleTab !== 'ALL' ? (
                    <div>
                      <p className="font-medium">No users matched your filter criteria.</p>
                      <button 
                        type="button" 
                        onClick={() => { setSearchTerm(''); setRoleTab('ALL'); }}
                        className="mt-2 text-xs text-[#0b2568] dark:text-[#93c5fd] underline font-semibold"
                      >
                        Clear filters
                      </button>
                    </div>
                  ) : (
                    <div>
                      <p className="font-medium">No users found in the registry.</p>
                      <p className="text-xs mt-1">Use the "Add User" or "Import CSV" button above to register members.</p>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ) : (
              filteredUsers.map((user) => (
                <TableRow key={user.id} className="hover:bg-[#f8fafc] dark:hover:bg-[#252525] border-b-[#dbe3ef] dark:border-b-[#2e2e2e]">
                  <TableCell className="font-mono text-xs font-semibold text-[#08215c] dark:text-[#93c5fd]">
                    {user.identifier ? (
                      <span className="bg-[#eef4ff] dark:bg-[#282828] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
                        {user.identifier}
                      </span>
                    ) : (
                      <span className="text-[#94a3b8] italic">None</span>
                    )}
                  </TableCell>
                  <TableCell className="font-semibold text-[#08215c] dark:text-[#f1f5f9] text-sm">
                    {user.fullName}
                  </TableCell>
                  <TableCell className="text-[#556987] dark:text-[#94a3b8] text-sm font-mono">
                    {user.email}
                  </TableCell>
                  <TableCell>
                    {getRoleBadge(user.role)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button 
                        type="button"
                        variant="ghost" 
                        size="icon" 
                        className="text-[#556987] dark:text-[#94a3b8] hover:text-[#08215c] dark:hover:text-[#f1f5f9] hover:bg-gray-100 dark:hover:bg-[#2e2e2e]"
                        onClick={() => openEditModal(user)}
                        title={`Edit ${user.fullName}`}
                        aria-label={`Edit ${user.fullName}`}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button 
                        type="button"
                        variant="ghost" 
                        size="icon" 
                        className="text-[#556987] dark:text-[#94a3b8] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                        onClick={() => setUserToDelete(user)}
                        disabled={isDeleting && userToDelete?.id === user.id}
                        title={`Delete ${user.fullName}`}
                        aria-label={`Delete ${user.fullName}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Add / Edit User Modal */}
      {(isAddModalOpen || isEditModalOpen) && (
      <ModalPortal isOpen={isAddModalOpen || isEditModalOpen}>
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSaving) {
              setIsAddModalOpen(false);
              setIsEditModalOpen(false);
            }
          }}
        >
          <div className="bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#383838] rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex justify-between items-center px-6 py-4 border-b border-[#dbe3ef] dark:border-[#333333] bg-[#f8fafc] dark:bg-[#181818]">
              <div>
                <h2 className="text-base font-bold text-[#08215c] dark:text-[#f1f5f9]">
                  {isEditModalOpen ? 'Edit User Record' : 'Register New User'}
                </h2>
                <p className="text-xs text-[#556987] dark:text-[#94a3b8] mt-0.5">
                  {isEditModalOpen ? 'Update profile and credential settings' : 'Add member to institutional directory'}
                </p>
              </div>
              <button 
                type="button"
                onClick={() => { if (!isSaving) { setIsAddModalOpen(false); setIsEditModalOpen(false); } }} 
                className="text-[#94a3b8] hover:text-[#08215c] dark:hover:text-white p-1 rounded-md transition-colors"
                aria-label="Close dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveUser} className="p-6 space-y-4">
              {formError && (
                <div className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3 border border-red-200 dark:border-red-800 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                  <p className="text-xs text-red-700 dark:text-red-300 font-medium">{formError}</p>
                </div>
              )}

              {/* Role Select */}
              <div>
                <label className="block text-xs font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                  Institutional Role <span className="text-red-500">*</span>
                </label>
                <select
                  className="w-full rounded-lg border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#252525] text-[#08215c] dark:text-[#f1f5f9] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b2568] dark:focus:ring-[#60a5fa] font-medium"
                  value={formData.role}
                  onChange={(e) => setFormData({...formData, role: e.target.value as UserRole})}
                  disabled={isSaving}
                >
                  <option value="STUDENT">Student (Respondent / Enrolled)</option>
                  <option value="FACULTY">Faculty (Proctor / Instructor)</option>
                  <option value="CLASS_TEACHER">Class Teacher (Assigned Classes)</option>
                  <option value="HOD">Head of Department (HOD)</option>
                  <option value="PRINCIPAL">Principal (Monitoring)</option>
                  <option value="COUNSELLOR">Student Counsellor</option>
                  <option value="COMMITTEE">Committee Member (Ethics Board)</option>
                  <option value="ADMIN">Administrator (Central Registry)</option>
                </select>
              </div>

              {/* Identifier Field */}
              <div>
                <label className="block text-xs font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                  {formData.role === 'STUDENT'
                    ? 'USN / Student ID'
                    : formData.role === 'FACULTY'
                    ? 'Faculty ID'
                    : formData.role === 'CLASS_TEACHER'
                    ? 'Class Teacher ID'
                    : formData.role === 'HOD'
                    ? 'HOD ID'
                    : formData.role === 'PRINCIPAL'
                    ? 'Principal ID'
                    : formData.role === 'COUNSELLOR'
                    ? 'Counsellor ID'
                    : formData.role === 'COMMITTEE'
                    ? 'Committee Member Code'
                    : 'Administrator ID'}
                  {(formData.role === 'STUDENT' || formData.role === 'FACULTY') && (
                    <span className="text-red-500 ml-1">*</span>
                  )}
                </label>
                <Input 
                  value={formData.identifier}
                  onChange={(e) => setFormData({...formData, identifier: e.target.value})}
                  placeholder={
                    formData.role === 'STUDENT' 
                      ? "Enter student USN / roll number"
                      : formData.role === 'FACULTY' 
                      ? "e.g. FAC-001" 
                      : "e.g. COM-001 (Optional)"
                  }
                  disabled={isSaving}
                  className="bg-white dark:bg-[#252525] border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#f1f5f9] text-sm"
                />
                <p className="text-[11px] text-[#556987] dark:text-[#94a3b8] mt-1">
                  {formData.role === 'STUDENT'
                    ? 'Used for student case lookup and notification delivery.'
                    : formData.role === 'CLASS_TEACHER'
                    ? 'Used to match this teacher to the classes assigned to them.'
                    : 'Institutional credential for verification and records.'}
                </p>
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <Input 
                  required
                  value={formData.fullName}
                  onChange={(e) => setFormData({...formData, fullName: e.target.value})}
                  placeholder="Full name as per college records"
                  disabled={isSaving}
                  className="bg-white dark:bg-[#252525] border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#f1f5f9] text-sm"
                />
              </div>

              {/* Email Address */}
              <div>
                <label className="block text-xs font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                  Email Address (Google SSO) <span className="text-red-500">*</span>
                </label>
                <Input 
                  required
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  placeholder="Enter email address"
                  disabled={isSaving}
                  className="bg-white dark:bg-[#252525] border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#f1f5f9] text-sm font-mono"
                />
                <p className="text-[11px] text-[#556987] dark:text-[#94a3b8] mt-1">
                  Must match the user's institutional Google account for Single Sign-On.
                </p>
              </div>

              {/* Student & Parent Record (Requirement 3A) — only for students */}
              {formData.role === 'STUDENT' && (
                <div className="pt-3 border-t border-[#dbe3ef] dark:border-[#333333] space-y-4">
                  <div>
                    <h3 className="text-xs font-bold text-[#08215c] dark:text-[#f1f5f9] uppercase tracking-wider">
                      Student & Parent Record
                    </h3>
                    <p className="text-[11px] text-[#556987] dark:text-[#94a3b8] mt-0.5">
                      Class assignment and parent contact details for notification delivery.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                        Section
                      </label>
                      <Input
                        value={formData.section}
                        onChange={(e) => setFormData({...formData, section: e.target.value})}
                        placeholder="e.g. A"
                        disabled={isSaving}
                        className="bg-white dark:bg-[#252525] border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#f1f5f9] text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                        Class Teacher
                      </label>
                      <Input
                        value={formData.classTeacher}
                        onChange={(e) => setFormData({...formData, classTeacher: e.target.value})}
                        placeholder="e.g. Prof. K. Venkatesh"
                        disabled={isSaving}
                        className="bg-white dark:bg-[#252525] border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#f1f5f9] text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                        Student Contact
                      </label>
                      <Input
                        value={formData.contact}
                        onChange={(e) => setFormData({...formData, contact: e.target.value})}
                        placeholder="+91 phone or email"
                        disabled={isSaving}
                        className="bg-white dark:bg-[#252525] border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#f1f5f9] text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                        Enrollment Status
                      </label>
                      <select
                        value={formData.status}
                        onChange={(e) => setFormData({...formData, status: e.target.value})}
                        disabled={isSaving}
                        className="w-full rounded-lg border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#252525] text-[#08215c] dark:text-[#f1f5f9] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b2568] dark:focus:ring-[#60a5fa] font-medium"
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="ON_LEAVE">On Leave</option>
                        <option value="GRADUATED">Graduated</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                        Parent Name
                      </label>
                      <Input
                        value={formData.parentName}
                        onChange={(e) => setFormData({...formData, parentName: e.target.value})}
                        placeholder="Full name as per college records"
                        disabled={isSaving}
                        className="bg-white dark:bg-[#252525] border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#f1f5f9] text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#08215c] dark:text-[#cbd5e1] uppercase tracking-wider mb-1.5">
                        Parent Contact
                      </label>
                      <Input
                        value={formData.parentContact}
                        onChange={(e) => setFormData({...formData, parentContact: e.target.value})}
                        placeholder="+91 phone or email"
                        disabled={isSaving}
                        className="bg-white dark:bg-[#252525] border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#f1f5f9] text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-3 border-t border-[#dbe3ef] dark:border-[#333333] flex justify-end gap-2.5">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }}
                  disabled={isSaving}
                  className="border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#cbd5e1]"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={isSaving}
                  className="bg-[#0b2568] text-white hover:bg-[#071947] dark:bg-white dark:text-[#181818] dark:hover:bg-gray-100 font-semibold shadow-xs"
                >
                  {isSaving ? 'Saving...' : isEditModalOpen ? 'Save Changes' : 'Create User'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </ModalPortal>
      )}

      {/* Delete Confirmation Dialog */}
      <ModalPortal isOpen={!!userToDelete}>
      {userToDelete && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeleting) {
              setUserToDelete(null);
            }
          }}
        >
          <div className="bg-white dark:bg-[#1e1e1e] border border-[#dbe3ef] dark:border-[#383838] rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center px-6 py-4 border-b border-red-100 dark:border-red-950/40 bg-red-50/60 dark:bg-red-950/20">
              <div className="flex items-center gap-2 text-red-700 dark:text-red-400">
                <AlertCircle className="h-5 w-5 shrink-0" />
                <h2 className="text-base font-bold text-red-900 dark:text-red-200">Confirm Deletion</h2>
              </div>
              <button 
                type="button"
                onClick={() => !isDeleting && setUserToDelete(null)} 
                disabled={isDeleting}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-3">
              <p className="text-sm text-[#08215c] dark:text-[#f1f5f9]">
                Are you sure you want to remove <span className="font-bold">{userToDelete.fullName}</span> from the registry?
              </p>
              
              <div className="p-3 bg-[#f8fafc] dark:bg-[#252525] rounded-lg border border-[#dbe3ef] dark:border-[#333333] text-xs text-[#556987] dark:text-[#94a3b8] space-y-1">
                <div><span className="font-semibold text-[#08215c] dark:text-[#cbd5e1]">Role:</span> {userToDelete.role}</div>
                <div><span className="font-semibold text-[#08215c] dark:text-[#cbd5e1]">Email:</span> {userToDelete.email}</div>
                {userToDelete.identifier && (
                  <div><span className="font-semibold text-[#08215c] dark:text-[#cbd5e1]">Identifier:</span> {userToDelete.identifier}</div>
                )}
              </div>

              <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                The user will immediately lose access to authenticated workflows.
              </p>
            </div>

            <div className="px-6 py-4 bg-[#f8fafc] dark:bg-[#181818] border-t border-[#dbe3ef] dark:border-[#333333] flex justify-end gap-2.5">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setUserToDelete(null)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button 
                type="button" 
                variant="destructive"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="font-semibold"
              >
                {isDeleting ? 'Deleting...' : 'Delete User'}
              </Button>
            </div>
          </div>
        </div>
      )}
      </ModalPortal>

      {/* Bulk CSV Import Modal */}
      <BulkCsvModal
        isOpen={isCsvModalOpen}
        onClose={() => setIsCsvModalOpen(false)}
        onSuccess={(count) => {
          setActionNotice({
            type: 'success',
            message: `Successfully imported ${count} user${count === 1 ? '' : 's'} in bulk!`
          });
          refresh();
        }}
      />
    </div>
  );
}
