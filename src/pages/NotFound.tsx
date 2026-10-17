import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { Scale, Building2, Sun, Moon, ArrowLeft } from 'lucide-react';
import { LegalLinks } from '../components/common/LegalLinks';

/**
 * 404 — intentionally quiet: one message, one action.
 * Shares the shell, spacing, and palette of the sign-in page so it reads as
 * part of the same product in both light and dark mode. The requested path is
 * shown because dead links (e.g. from notifications to removed cases) are a
 * real scenario — it makes the failure reportable.
 */
export default function NotFound() {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();

  const returnPath = user ? `/${user.role.toLowerCase()}` : '/login';
  const returnLabel = user ? 'Return to your dashboard' : 'Return to sign in';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-[#181818] text-slate-900 dark:text-[#f5f5f5] transition-colors animate-page-enter">
      {/* Header — identical shell to the sign-in page */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 dark:border-[#333333] bg-white dark:bg-[#181818] px-6 lg:px-8">
        <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-[#f5f5f5]">
          <Building2 className="h-5 w-5 text-slate-900 dark:text-[#f47b32]" />
          <span>RNS First Grade College (Autonomous)</span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle visual theme"
          className="inline-flex items-center justify-center p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#282828] border border-slate-200 dark:border-[#333333] transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
        <div className="w-full max-w-md text-center animate-slide-up">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-lg bg-slate-900 dark:bg-[#262626] border border-transparent dark:border-[#383838]">
            <Scale className="h-6 w-6 text-white dark:text-[#f47b32]" aria-hidden="true" />
          </div>

          <p aria-hidden="true" className="mt-8 text-7xl font-bold tracking-tight text-[#08215c] dark:text-[#f5f5f5]">
            404
          </p>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#ffffff]">
            Page not found
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-[#CDCDCD]">
            The page you requested doesn't exist, was moved, or you don't have access to it. Check the address, or
            return to your workspace.
          </p>

          <div className="mt-8">
            <Link
              to={returnPath}
              className="inline-flex items-center justify-center gap-2 h-10 px-6 rounded-md text-sm font-medium shadow-sm transition-colors bg-gray-900 text-white hover:bg-gray-800 dark:bg-[#3b82f6] dark:hover:bg-[#2563eb] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-950 dark:focus-visible:ring-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {returnLabel}
            </Link>
          </div>

          <p className="mt-10 text-xs text-slate-400 dark:text-[#a1a1aa] break-all">
            Requested path: {location.pathname}
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-[#333333] bg-white dark:bg-[#181818] py-6">
        <div className="mx-auto max-w-2xl px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <LegalLinks />
          <p className="text-xs text-slate-400 dark:text-[#a1a1aa]">
            Discipline Monitoring System v1.0.0
          </p>
        </div>
      </footer>
    </div>
  );
}
