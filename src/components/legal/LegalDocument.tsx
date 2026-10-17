import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Scale, Building2, Sun, Moon, ArrowLeft } from 'lucide-react';
import { LegalLinks } from '../common/LegalLinks';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

/**
 * Shared shell for the Privacy Policy and Terms of Use pages.
 * Same standalone shell as the sign-in and 404 pages (institution header,
 * theme toggle, footer) so all public pages read as one product in both
 * light and dark mode.
 */
export const LegalDocument: React.FC<{
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}> = ({ title, updated, intro, sections }) => {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const returnPath = user ? `/${user.role.toLowerCase()}` : '/login';
  const returnLabel = user ? 'Back to dashboard' : 'Back to sign in';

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

      {/* Document */}
      <main className="flex-1 px-6 py-10 lg:py-14">
        <div className="mx-auto max-w-2xl animate-slide-up">
          <Link
            to={returnPath}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f5] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {returnLabel}
          </Link>

          <div className="mt-6 flex items-center gap-3">
            <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 dark:bg-[#262626] border border-transparent dark:border-[#383838]">
              <Scale className="h-4.5 w-4.5 text-white dark:text-[#f47b32]" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#ffffff] sm:text-3xl">
              {title}
            </h1>
          </div>
          <p className="mt-2 text-xs text-slate-400 dark:text-[#a1a1aa]">Last updated: {updated}</p>
          <p className="mt-5 text-sm leading-relaxed text-slate-600 dark:text-[#CDCDCD]">{intro}</p>

          <div className="mt-10 space-y-9">
            {sections.map((section, index) => (
              <section key={section.heading} aria-labelledby={`legal-section-${index}`}>
                <h2
                  id={`legal-section-${index}`}
                  className="text-base font-semibold text-slate-900 dark:text-[#f5f5f5]"
                >
                  {index + 1}. {section.heading}
                </h2>
                <div className="mt-2 space-y-2">
                  {section.paragraphs.map((paragraph, pIndex) => (
                    <p key={pIndex} className="text-sm leading-relaxed text-slate-600 dark:text-[#CDCDCD]">
                      {paragraph}
                    </p>
                  ))}
                </div>
                {section.bullets && (
                  <ul className="mt-3 space-y-1.5 list-disc pl-5">
                    {section.bullets.map((bullet, bIndex) => (
                      <li key={bIndex} className="text-sm leading-relaxed text-slate-600 dark:text-[#CDCDCD]">
                        {bullet}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-[#333333] bg-white dark:bg-[#181818] py-6">
        <div className="mx-auto max-w-2xl px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <LegalLinks />
          <p className="text-xs text-slate-400 dark:text-[#a1a1aa]">
            &copy; {new Date().getFullYear()} RNS First Grade College
          </p>
        </div>
      </footer>
    </div>
  );
};
