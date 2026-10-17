import React, { useState } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Sidebar } from './Sidebar';
import { InstitutionHeader } from '../institutional/InstitutionHeader';
import { NotificationPanel } from '../notifications/NotificationPanel';
import { LoadingScreen } from '../common/LoadingScreen';

export const AppLayout: React.FC = () => {
  const { user, loading } = useAuth();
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

