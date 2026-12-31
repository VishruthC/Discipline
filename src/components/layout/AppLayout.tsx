import React, { useState } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Sidebar } from './Sidebar';
import { InstitutionHeader } from '../institutional/InstitutionHeader';
import { NotificationPanel } from '../notifications/NotificationPanel';
import { LoadingScreen } from '../common/LoadingScreen';

export const AppLayout: React.FC = () => {
  const { user, loading, authNotice, dismissAuthNotice } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (loading) {
    return <LoadingScreen message="Initializing Registry Workspace..." />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#f2f5fa] dark:bg-[#181818] text-[#0a1f44] dark:text-[#f5f5f5] transition-colors animate-page-enter">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block h-full shrink-0">
        <Sidebar />
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 dark:bg-black/80 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex w-64 max-w-[85%] flex-col bg-white dark:bg-[#1e1e1e] shadow-2xl border-r dark:border-[#333333]">
            <Sidebar mobile onClose={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <InstitutionHeader onMenuClick={() => setMobileMenuOpen(true)} />

        {/* Shown only while an account's access disagrees with its recorded
            role — never on a correctly provisioned account. */}
        {authNotice && (
          <div
            role="alert"
            className="mx-4 sm:mx-6 lg:mx-8 mt-4 px-4 py-2.5 rounded-[6px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start justify-between gap-3"
          >
            <p className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              <span className="font-bold">{authNotice.title}.</span> {authNotice.message}
            </p>
            <button
              type="button"
              onClick={dismissAuthNotice}
              aria-label="Dismiss"
              className="shrink-0 text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-100 transition-colors cursor-pointer text-xs font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-6 pb-8">
          {/* Content column: the wrapper caps the workspace at 1400px and
              centers it in the space beside the sidebar. [&>*]:mx-auto
              centers any page that further constrains itself (max-w-5xl,
              max-w-6xl, ...) — full-width pages are unaffected because auto
              margins resolve to 0 on full-width blocks. New pages are
              centered automatically without needing their own mx-auto. */}
          <div key={location.pathname} className="mx-auto max-w-[1400px] [&>*]:mx-auto animate-slide-up">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Live Disciplinary Notification Squeeze-Out Panel */}
      <NotificationPanel />
    </div>
  );
};

