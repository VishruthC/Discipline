import React, { useState } from 'react';
import { useCases } from '../../hooks/useData';
import { api } from '../../lib/api';
import { SectionCard, SectionHeader, StatusBadge } from '../../components/institutional/DesignSystem';
import { Settings, Database, Trash2, CheckCircle2, ShieldAlert, Save } from 'lucide-react';
import { SUPPORT_EMAIL } from '../../components/common/LegalLinks';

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
  const [institutionName, setInstitutionName] = useState(() => loadSettings().institutionName);
  const [contactEmail, setContactEmail] = useState(() => loadSettings().contactEmail);
  const [guardianAlerts, setGuardianAlerts] = useState(() => loadSettings().guardianAlerts);
  const [defenseWindow, setDefenseWindow] = useState(() => loadSettings().defenseWindow);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleClearDatabase = async () => {
    if (!window.confirm('Are you sure you want to wipe all records from the case ledger? This will reset the database to a clean zero-case state.')) {
      return;
    }
    setIsProcessing(true);
    await api.clearDatabase();
    if (refresh) await refresh();
    setIsProcessing(false);
    setStatusMessage('Database cleared. Ledger is currently at 0 cases.');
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
      setStatusMessage('Governance parameters saved on this device.');
    } catch {
      setStatusMessage('Could not save parameters — browser storage is unavailable.');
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
        <div className="p-3 bg-[#edfdf7] dark:bg-[#064e3b]/30 border border-[#bbf7d0] dark:border-[#065f46] rounded-[6px] flex items-center gap-2 text-xs font-bold text-[#087a69] dark:text-[#34d399]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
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
