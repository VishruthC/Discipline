import React, { useState } from 'react';
import { useCases, useAllCategories, useActionTypes } from '../../hooks/useData';
import { api } from '../../lib/api';
import { SectionCard, SectionHeader, StatusBadge } from '../../components/institutional/DesignSystem';
import { ClassAssignmentSection } from '../../components/institutional/ClassAssignmentSection';
import { Settings, Database, Trash2, CheckCircle2, ShieldAlert, Save, ListChecks, Plus, Edit2 } from 'lucide-react';
import { SUPPORT_EMAIL } from '../../components/common/LegalLinks';
import { ViolationCategory } from '../../types';
import { planRecommendedCategorySeed } from '../../lib/recommendedCategories';
import { planRecommendedActionTypes, RECOMMENDED_ACTION_TYPES } from '../../lib/recommendedActionTypes';

// Governance parameters are persisted on this device until server-side
// settings storage is available. Key lives beside the other store keys in api.ts.
const SETTINGS_KEY = 'disciplinary_system_settings';

interface GovernanceSettings {
  institutionName: string;
  contactEmail: string;
  guardianAlerts: boolean;
  defenseWindow: boolean;
}

const DEFAULT_SETTINGS: GovernanceSettings = {
  institutionName: 'RNS First Grade College (Autonomous)',
  contactEmail: SUPPORT_EMAIL,
  guardianAlerts: true,
  defenseWindow: true,
};

function loadSettings(): GovernanceSettings {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored) return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
  } catch {
    // Corrupt or unavailable local storage — fall back to defaults
  }
  return DEFAULT_SETTINGS;
}

export default function AdminSettings() {
  const { cases, refresh } = useCases();
  const { categories, loading: categoriesLoading, error: categoriesError, refresh: refreshCategories } =
    useAllCategories();
  const { actionTypes, loading: actionTypesLoading, error: actionTypesError, refresh: refreshActionTypes } =
    useActionTypes();
  const [institutionName, setInstitutionName] = useState(() => loadSettings().institutionName);
  const [contactEmail, setContactEmail] = useState(() => loadSettings().contactEmail);
  const [guardianAlerts, setGuardianAlerts] = useState(() => loadSettings().guardianAlerts);
  const [defenseWindow, setDefenseWindow] = useState(() => loadSettings().defenseWindow);
  const [statusMessage, setStatusMessage] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // ── Violation category management (admin only) ──
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDescription, setNewCategoryDescription] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  const flash = (message: string, tone: 'success' | 'error' = 'success', ms = 4000) => {
    setStatusMessage({ text: message, tone });
    setTimeout(() => setStatusMessage(null), ms);
  };

  const handleAddCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    if (categories.some((c) => c.name.trim().toLowerCase() === name.toLowerCase())) {
      flash('A category with that name already exists.', 'error');
      return;
    }

    setIsSavingCategory(true);
    try {
      await api.createCategory({ name, description: newCategoryDescription.trim() || undefined });
      setNewCategoryName('');
      setNewCategoryDescription('');
      await refreshCategories?.();
      flash(`Category "${name}" added.`);
    } catch {
      flash('Could not save the category. Check your administrator permissions and try again.', 'error');
    }
    setIsSavingCategory(false);
  };

  const saveCategoryEdit = async (id: string) => {
    const name = draftName.trim();
    if (!name) {
      flash('A category name is required.', 'error');
      return;
    }

    setIsSavingCategory(true);
    try {
      await api.updateCategory(id, { name, description: draftDescription.trim() || undefined });
      setEditingId(null);
      await refreshCategories?.();
      flash('Category updated.');
    } catch {
      flash('Could not update the category. Check your administrator permissions and try again.', 'error');
    }
    setIsSavingCategory(false);
  };

  const toggleCategory = async (category: ViolationCategory) => {
    setIsSavingCategory(true);
    try {
      await api.updateCategory(category.id, { disabled: !category.disabled });
      await refreshCategories?.();
      flash(
        category.disabled
          ? `"${category.name}" enabled and available on reporting forms.`
          : `"${category.name}" disabled and hidden from reporting forms.`
      );
    } catch {
      flash('Could not change the category status. Check your administrator permissions and try again.', 'error');
    }
    setIsSavingCategory(false);
  };

  /** Idempotent: creates only recommended categories that do not exist yet. */

  const handleSeedRecommendedActionTypes = async () => {
    setIsSavingCategory(true);
    try {
      const { toCreate, skipCount } = planRecommendedActionTypes(actionTypes || []);
      for (const planned of toCreate) {
        await api.createActionType({ id: planned.id, name: planned.name, description: planned.description });
      }
      await refreshActionTypes?.();
      if (toCreate.length === 0) {
        flash('All recommended action types already exist (' + skipCount + ' checked). Nothing was changed.');
      } else {
        const plural = toCreate.length === 1 ? '' : 's';
        const extra = skipCount > 0 ? ', ' + skipCount + ' already existed' : '';
        flash(toCreate.length + ' action type' + plural + ' added' + extra + '.');
      }
    } catch {
      flash('Could not restore the recommended action types. Check your administrator permissions and try again.', 'error');
    }
    setIsSavingCategory(false);
  };
  const missingRecommendedActionTypes = planRecommendedActionTypes(actionTypes || []).toCreate.length;
  const handleSeedRecommendedCategories = async () => {
    setIsSavingCategory(true);
    try {
      const { toCreate, skipCount } = planRecommendedCategorySeed(categories);

      for (const planned of toCreate) {
        await api.createCategory({ id: planned.id, name: planned.name, description: planned.description });
      }

      await refreshCategories?.();
      flash(
        toCreate.length === 0
          ? `All recommended categories already exist (${skipCount} checked). Nothing was changed.`
          : `${toCreate.length} categor${toCreate.length === 1 ? 'y' : 'ies'} added${
              skipCount > 0 ? `, ${skipCount} already existed` : ''
            }.`
      );
    } catch {
      flash('Could not restore the recommended categories. Check your administrator permissions and try again.', 'error');
    }
    setIsSavingCategory(false);
  };

  const handleClearDatabase = async () => {
    if (!window.confirm('Are you sure you want to wipe all records from the case ledger? This will reset the database to a clean zero-case state.')) {
      return;
    }
    setIsProcessing(true);
    await api.clearDatabase();
    if (refresh) await refresh();
    setIsProcessing(false);
    setStatusMessage({ text: 'Database cleared. Ledger is currently at 0 cases.', tone: 'success' });
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleSaveSettings = () => {
    try {
      const settings: GovernanceSettings = {
        institutionName: institutionName.trim() || DEFAULT_SETTINGS.institutionName,
        contactEmail: contactEmail.trim() || DEFAULT_SETTINGS.contactEmail,
        guardianAlerts,
        defenseWindow,
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      setStatusMessage({ text: 'Governance parameters saved on this device.', tone: 'success' });
    } catch {
      setStatusMessage({ text: 'Could not save parameters — browser storage is unavailable.', tone: 'error' });
    }
    setTimeout(() => setStatusMessage(null), 3500);
  };

  return (
    <div className="space-y-6 max-w-4xl pb-12 animate-slide-up">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dbe3ef] dark:border-[#333333] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#08215c] dark:text-[#f1f5f9] tracking-tight">
            Governance & Database Parameters
          </h1>
          <p className="text-xs text-[#556987] dark:text-[#94a3b8] mt-1 font-medium">
            System configuration, ledger persistence controls, and institutional rules
          </p>
        </div>
      </div>

      {statusMessage && (
        <div
          role={statusMessage.tone === 'error' ? 'alert' : 'status'}
          className={`p-3 border rounded-[6px] flex items-center gap-2 text-xs font-bold ${
            statusMessage.tone === 'error'
              ? 'bg-[#feeef0] dark:bg-[#3b1219]/60 border-[#fecdd3] dark:border-[#7f1d1d] text-[#7f1d1d] dark:text-[#fecaca]'
              : 'bg-[#edfdf7] dark:bg-[#064e3b]/30 border-[#bbf7d0] dark:border-[#065f46] text-[#087a69] dark:text-[#34d399]'
          }`}
        >
          {statusMessage.tone === 'error' ? (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* 1. Database Persistence & Ledger Controls */}
      <SectionCard>
        <SectionHeader
          icon={Database}
          title="Central Database Ledger Management"
          badge={<span className="text-[10px] font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#282828] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">{cases.length} LIVE CASES</span>}
        />
        <div className="p-5 space-y-4">
          <p className="text-xs text-[#556987] dark:text-[#94a3b8] leading-relaxed">
            Manage live ledger records directly. You can wipe all records to reset the database to a clean, zero-case production state.
          </p>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={isProcessing || cases.length === 0}
              onClick={handleClearDatabase}
              className="px-4 py-2 text-xs font-bold rounded-[6px] border border-[#fecaca] dark:border-[#ef4444]/40 bg-[#fef2f2] dark:bg-[#ef4444]/10 text-[#b91c1c] dark:text-[#f87171] hover:bg-[#fee2e2] dark:hover:bg-[#ef4444]/20 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All Ledger Records (0 Cases)</span>
            </button>
          </div>
        </div>
      </SectionCard>

      {/* 2. Institutional General Configuration */}
      <SectionCard>
        <SectionHeader icon={Settings} title="Institution & Governance Parameters" />
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#08215c] dark:text-[#f1f5f9]">
                Institution Name
              </label>
              <input
                type="text"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#333333] bg-white dark:bg-[#181818] text-[#08215c] dark:text-[#f1f5f9] outline-none focus:border-[#2563eb]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#08215c] dark:text-[#f1f5f9]">
                Office of Student Conduct Email
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#333333] bg-white dark:bg-[#181818] text-[#08215c] dark:text-[#f1f5f9] outline-none focus:border-[#2563eb]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#edf2f9] dark:border-[#2a2a2a] space-y-3">
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <span className="text-xs font-bold text-[#08215c] dark:text-[#f1f5f9]">Guardian Automated Notification Dispatch</span>
                <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Automatically flag cases for parental notification when severity is MAJOR or CRITICAL.</p>
              </div>
              <input
                type="checkbox"
                checked={guardianAlerts}
                onChange={(e) => setGuardianAlerts(e.target.checked)}
                className="w-4 h-4 accent-[#08215c]"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <span className="text-xs font-bold text-[#08215c] dark:text-[#f1f5f9]">Student Formal Defense Window</span>
                <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">Permit students to submit written statement within 48 hours of citation delivery.</p>
              </div>
              <input
                type="checkbox"
                checked={defenseWindow}
                onChange={(e) => setDefenseWindow(e.target.checked)}
                className="w-4 h-4 accent-[#08215c]"
              />
            </label>
          </div>
        </div>
      </SectionCard>

      {/* 3. VIOLATION CATEGORY TAXONOMY — required before incidents can be filed */}
      <SectionCard>
        <SectionHeader
          icon={ListChecks}
          title="Violation Categories"
          subtitle="Categories offered to staff when filing an incident report"
          badge={
            <span className="text-[10px] font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
              {categories.length} CONFIGURED
            </span>
          }
        />

        <div className="p-5 space-y-4">
          {categoriesLoading && (
            <p className="text-xs text-[#64748b] dark:text-[#a1a1aa]">Loading categories…</p>
          )}

          {!categoriesLoading && categoriesError && (
            <div
              role="alert"
              className="p-3 rounded-[6px] bg-[#feeef0] dark:bg-[#3b1219]/60 border border-[#fecdd3] dark:border-[#7f1d1d] flex items-center justify-between gap-3"
            >
              <p className="text-xs text-[#7f1d1d] dark:text-[#fecaca]">
                We couldn't load the category list. This is a loading failure — it does not mean no categories exist.
              </p>
              <button
                type="button"
                onClick={() => refreshCategories?.()}
                className="shrink-0 text-[11px] font-bold text-[#b91c1c] dark:text-[#fca5a5] underline hover:no-underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Existing categories */}
          {!categoriesLoading && !categoriesError && categories.length > 0 && (
            <div className="divide-y divide-[#edf2f9] dark:divide-[#333333] border border-[#edf2f9] dark:border-[#333333] rounded-[6px]">
              {categories.map((c) => {
                const isEditing = editingId === c.id;
                return (
                  <div key={c.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    {isEditing ? (
                      <div className="flex-1 space-y-2">
                        <input
                          type="text"
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          aria-label={`Category name for ${c.name}`}
                          className="w-full text-xs p-2 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] outline-none focus:border-[#2563eb] text-[#08215c] dark:text-[#f1f5f9]"
                        />
                        <input
                          type="text"
                          value={draftDescription}
                          onChange={(e) => setDraftDescription(e.target.value)}
                          placeholder="Description (optional)"
                          aria-label={`Description for ${c.name}`}
                          className="w-full text-xs p-2 rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] outline-none focus:border-[#2563eb] text-[#08215c] dark:text-[#f1f5f9]"
                        />
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#08215c] dark:text-[#f1f5f9] truncate">{c.name}</p>
                        {c.description && (
                          <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] truncate">{c.description}</p>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                      {!isEditing && (
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                            c.disabled
                              ? 'text-[#64748b] dark:text-[#a1a1aa] bg-[#f1f5f9] dark:bg-[#262626] border-[#e2e8f0] dark:border-[#383838]'
                              : 'text-[#087a69] dark:text-[#34d399] bg-[#edfdf7] dark:bg-[#064e3b]/40 border-[#bbf7d0] dark:border-[#065f46]'
                          }`}
                        >
                          {c.disabled ? 'Disabled' : 'Enabled'}
                        </span>
                      )}

                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void saveCategoryEdit(c.id)}
                            disabled={isSavingCategory}
                            className="px-2.5 py-1 text-[11px] font-bold rounded-[6px] bg-[#08215c] dark:bg-[#333333] text-white dark:text-[#202020] hover:bg-[#061845] dark:hover:bg-[#444444] disabled:opacity-50 cursor-pointer"
                          >
                            {isSavingCategory ? 'Saving…' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setDraftName('');
                              setDraftDescription('');
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] text-[#64748b] dark:text-[#a1a1aa] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(c.id);
                              setDraftName(c.name);
                              setDraftDescription(c.description || '');
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#f1f5f9] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] cursor-pointer inline-flex items-center gap-1"
                          >
                            <Edit2 className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleCategory(c)}
                            disabled={isSavingCategory}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] text-[#08215c] dark:text-[#f1f5f9] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] disabled:opacity-50 cursor-pointer"
                          >
                            {c.disabled ? 'Enable' : 'Disable'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Genuinely empty */}
          {!categoriesLoading && !categoriesError && categories.length === 0 && (
            <div className="p-4 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-dashed border-[#dbe3ef] dark:border-[#383838] text-center">
              <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">No categories configured</p>
              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] mt-1">
                The category list is empty, so staff cannot file incident reports. Add categories below or restore the
                recommended set.
              </p>
            </div>
          )}

          {/* Add a category */}
          <div className="pt-2 border-t border-[#edf2f9] dark:border-[#2a2a2a] space-y-2.5">
            <label htmlFor="new-category-name" className="block text-[11px] font-bold text-[#08215c] dark:text-[#f1f5f9] uppercase tracking-wider">
              Add Category <span className="text-red-500">*</span>
            </label>
            <input
              id="new-category-name"
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="e.g. Library Conduct"
              className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#333333] focus:border-[#2563eb] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f1f5f9]"
            />
            <input
              type="text"
              value={newCategoryDescription}
              onChange={(e) => setNewCategoryDescription(e.target.value)}
              placeholder="Short description shown to staff (optional)"
              aria-label="Description for the new category"
              className="w-full text-xs p-2.5 rounded-[6px] border border-[#dbe3ef] dark:border-[#333333] focus:border-[#2563eb] bg-white dark:bg-[#181818] outline-none text-[#08215c] dark:text-[#f1f5f9]"
            />
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void handleAddCategory()}
                disabled={isSavingCategory || !newCategoryName.trim()}
                className="px-4 py-2 text-xs font-bold rounded-[6px] bg-[#08215c] dark:bg-[#333333] text-white dark:text-[#202020] hover:bg-[#061845] dark:hover:bg-[#444444] disabled:opacity-50 transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isSavingCategory ? 'Saving…' : 'Add Category'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSeedRecommendedCategories()}
                disabled={isSavingCategory}
                className="px-4 py-2 text-xs font-bold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] text-[#08215c] dark:text-[#f1f5f9] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] disabled:opacity-50 transition-colors flex items-center gap-2 cursor-pointer"
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span>Restore Recommended Categories</span>
              </button>
            </div>
            <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
              Restoring only adds categories that are missing (matched by id or name). Existing categories and any
              changes you have made are left untouched.
            </p>
          </div>
        </div>
      </SectionCard>


      {/* 4. DISCIPLINARY ACTION TYPES */}
      <SectionCard>
        <SectionHeader
          icon={ListChecks}
          title="Disciplinary Action Types"
          subtitle="Action types available when the Discipline Committee assigns disciplinary actions"
          badge={
            <span className="text-[10px] font-bold text-[#08215c] dark:text-[#93c5fd] bg-[#eef4ff] dark:bg-[#202020] px-2 py-0.5 rounded border border-[#d6e3f8] dark:border-[#383838]">
              {(actionTypes || []).length} CONFIGURED
            </span>
          }
        />
        <div className="p-5 space-y-4">
          <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
            The recommended set contains {RECOMMENDED_ACTION_TYPES.length} action types.{' '}
            {!actionTypesLoading && !actionTypesError
              ? missingRecommendedActionTypes === 0
                ? 'All are configured.'
                : `${missingRecommendedActionTypes} missing.`
              : ''}
          </p>
          {actionTypesLoading && (
            <p className="text-xs text-[#64748b] dark:text-[#a1a1aa]">Loading action types…</p>
          )}
          {!actionTypesLoading && actionTypesError && (
            <div role="alert" className="p-3 rounded-[6px] bg-[#feeef0] dark:bg-[#3b1219]/60 border border-[#fecdd3] dark:border-[#7f1d1d] flex items-center justify-between gap-3">
              <p className="text-xs text-[#7f1d1d] dark:text-[#fecaca]">We couldn't load the action type list.</p>
              <button type="button" onClick={() => refreshActionTypes?.()} className="shrink-0 text-[11px] font-bold text-[#b91c1c] dark:text-[#fca5a5] underline hover:no-underline cursor-pointer">Retry</button>
            </div>
          )}
          {!actionTypesLoading && !actionTypesError && (actionTypes || []).length > 0 && (
            <div className="divide-y divide-[#edf2f9] dark:divide-[#333333] border border-[#edf2f9] dark:border-[#333333] rounded-[6px]">
              {(actionTypes || []).map((a) => (
                <div key={a.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#08215c] dark:text-[#f1f5f9] truncate">{a.name}</p>
                    {a.description && <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] truncate">{a.description}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
          {!actionTypesLoading && !actionTypesError && (actionTypes || []).length === 0 && (
            <div className="p-4 rounded-[6px] bg-[#f8fafc] dark:bg-[#202020] border border-dashed border-[#dbe3ef] dark:border-[#383838] text-center">
              <p className="text-xs font-semibold text-[#08215c] dark:text-[#f5f5f5]">No action types configured</p>
              <p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] mt-1">Restore the recommended set.</p>
            </div>
          )}
          <div className="pt-2 border-t border-[#edf2f9] dark:border-[#2a2a2a] flex flex-wrap gap-2.5">
            <button type="button" onClick={() => void handleSeedRecommendedActionTypes()} disabled={isSavingCategory} className="px-4 py-2 text-xs font-bold rounded-[6px] border border-[#dbe3ef] dark:border-[#383838] bg-white dark:bg-[#181818] text-[#08215c] dark:text-[#f1f5f9] hover:bg-[#f1f5f9] dark:hover:bg-[#282828] disabled:opacity-50 transition-colors flex items-center gap-2 cursor-pointer">
              <ListChecks className="w-3.5 h-3.5" />
              <span>
                Restore Recommended Action Types
                {!actionTypesLoading && !actionTypesError && missingRecommendedActionTypes > 0
                  ? ` (${missingRecommendedActionTypes} missing)`
                  : ''}
              </span>
            </button>
          </div>
        </div>
      </SectionCard>
      {/* 5. CLASS TEACHER ASSIGNMENTS */}
      <ClassAssignmentSection />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSaveSettings}
          className="px-5 py-2.5 rounded-[6px] bg-[#08215c] dark:bg-[#ffffff] text-white dark:text-[#202020] hover:bg-[#061845] dark:hover:bg-gray-100 text-xs font-bold transition-colors shadow-sm flex items-center gap-2 uppercase tracking-wider"
        >
          <Save className="w-4 h-4" />
          <span>Save Governance Parameters</span>
        </button>
      </div>
    </div>
  );
}








