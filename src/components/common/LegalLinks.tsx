import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Footer links shared by every standalone page (sign-in, 404, legal pages).
 * Every link resolves to a real destination — no dead anchors.
 *
 * SUPPORT_EMAIL: replace with the college's real helpdesk address before
 * deployment. It is used for the IT Support mailto link and referenced in the
 * legal documents.
 */
export const SUPPORT_EMAIL = 'it.support@rnsfgc.edu.in';

const linkClass =
  'text-xs font-medium text-slate-500 dark:text-[#a1a1aa] hover:text-slate-900 dark:hover:text-[#f5f5f5] hover:underline transition-colors';

export const LegalLinks: React.FC = () => (
  <nav aria-label="Legal and support" className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium">
    <Link to="/privacy" className={linkClass}>
      Privacy Policy
    </Link>
    <Link to="/terms" className={linkClass}>
      Terms of Use
    </Link>
    <a href={`mailto:${SUPPORT_EMAIL}`} className={linkClass}>
      IT Support
    </a>
  </nav>
);
