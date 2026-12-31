import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  LayoutDashboard,
  FileText,
  Users,
  Settings,
  ShieldAlert,
  Scale,
  BarChart2,
  ShieldCheck,
  UserCheck,
  LogOut
} from 'lucide-react';
import { cn } from '../../lib/utils';

interface SidebarProps {
  mobile?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobile, onClose }) => {
  const { user, logout } = useAuth();
  const location = useLocation();

  const getInstitutionalTitle = (role?: string) => {
    switch (role) {
      case 'ADMIN':
        return 'Administrator';
      case 'COMMITTEE':
        return 'Discipline Committee';
      case 'FACULTY':
        return 'Faculty Member';
      case 'CLASS_TEACHER':
        return 'Class Teacher';
      case 'HOD':
        return 'Head of Department';
      case 'PRINCIPAL':
        return 'Principal';
      case 'COUNSELLOR':
        return 'Student Counsellor';
      case 'STUDENT':
        return 'Student';
      default:
        return 'Staff Member';
    }
  };

  const navItems = {
    STUDENT: [
      { name: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
      { name: 'My Cases', path: '/student/cases', icon: FileText },
    ],
    FACULTY: [
      { name: 'Dashboard', path: '/faculty/dashboard', icon: LayoutDashboard },
      { name: 'Report Violation', path: '/faculty/report', icon: ShieldAlert },
      { name: 'My Reports', path: '/faculty/reports', icon: FileText },
    ],
    CLASS_TEACHER: [
      { name: 'My Classes', path: '/classteacher/dashboard', icon: LayoutDashboard },
      { name: 'Report Incident', path: '/faculty/report', icon: ShieldAlert },
    ],
    HOD: [
      { name: 'Dashboard', path: '/hod/dashboard', icon: LayoutDashboard },
      { name: 'Cases & Hearings', path: '/hod/cases', icon: Scale },
      { name: 'Parent Meetings', path: '/hod/parent-meetings', icon: Users },
      { name: 'Reports', path: '/reports', icon: FileText },
    ],
    PRINCIPAL: [
      { name: 'Dashboard', path: '/principal/dashboard', icon: LayoutDashboard },
      { name: 'Reports', path: '/reports', icon: FileText },
    ],
    COUNSELLOR: [
      { name: 'Dashboard', path: '/counsellor/dashboard', icon: LayoutDashboard },
      { name: 'Counselling Records', path: '/counsellor/records', icon: FileText },
    ],
    COMMITTEE: [
      { name: 'Dashboard', path: '/committee/dashboard', icon: LayoutDashboard },
      { name: 'Cases & Hearings', path: '/committee/queue', icon: Scale },
      { name: 'Analytics', path: '/committee/analytics', icon: BarChart2 },
      { name: 'Reports', path: '/reports', icon: FileText },
    ],
    ADMIN: [
      { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
      { name: 'Cases', path: '/admin/cases', icon: Scale },
      { name: 'Students & Users', path: '/admin/users', icon: Users },
      { name: 'Parent Meetings', path: '/admin/parent-meetings', icon: UserCheck },
      { name: 'Reports', path: '/reports', icon: FileText },
      { name: 'Settings', path: '/admin/settings', icon: Settings },
    ],
  };

  const items = user ? navItems[user.role] : [];

  const isItemActive = (itemPath: string) => {
    const current = location.pathname;
    if (current === itemPath) return true;

    // Handle dashboard aliases: /admin <=> /admin/dashboard, /faculty <=> /faculty/dashboard, etc.
    if (itemPath.endsWith('/dashboard')) {
      const base = itemPath.replace('/dashboard', '');
      if (current === base || current === `${base}/`) return true;
    }

    // For nested child pages (e.g. /faculty/reports/123 matching /faculty/reports),
    // strictly require a trailing slash so '/faculty/report' does not match '/faculty/reports'
    if (current.startsWith(`${itemPath}/`)) {
      return true;
    }

    return false;
  };

  return (
    <div
      className={cn(
        "flex h-full flex-col border-r border-[#dbe3ef] dark:border-[#333333] bg-white dark:bg-[#1e1e1e] select-none transition-colors",
        mobile ? "w-full" : "w-64"
      )}
    >
      {/* 1. Institutional Logo & Header */}
      <div className="p-5 pb-3 shrink-0">
        <div className="flex items-center gap-3">
          {/* Institutional Shield Badge */}
          <div className="w-10 h-10 rounded-[8px] bg-[#072159] dark:bg-[#252525] p-0.5 shadow-sm flex items-center justify-center shrink-0 border border-[#0d2a6b] dark:border-[#383838]">
            <div className="w-full h-full rounded-[6px] bg-gradient-to-br from-[#0c2e7c] to-[#061845] dark:from-[#2a2a2a] dark:to-[#1a1a1a] flex items-center justify-center relative overflow-hidden">
              {/* Inner gold / orange crest accent */}
              <div className="w-4 h-4 rounded-full bg-[#f47b32]/20 absolute -top-1 -right-1" />
              <ShieldCheck className="w-5 h-5 text-[#FFFFFF] dark:text-[#f47b32] drop-shadow-xs" />
            </div>
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#08215c] dark:text-[#f5f5f5] tracking-tight leading-none">
              Discipline
            </h1>
            <p className="text-[10px] font-semibold tracking-wider text-[#64748b] dark:text-[#a1a1aa] uppercase mt-1">
              Dept. Student Affairs
            </p>
          </div>
        </div>
      </div>

      {/* 2. Navigation Links */}
      <div className="flex flex-1 flex-col overflow-y-auto px-3 py-2">
        <nav className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item.path);
            return (
              <NavLink
                key={item.name}
                to={item.path}
                onClick={onClose}
                className={cn(
                  "group flex items-center rounded-[8px] px-3.5 py-2.5 text-xs font-semibold transition-all cursor-pointer",
                  active
                    ? "bg-[#0b2568] dark:bg-[#2e2e2e] text-white shadow-xs font-bold border border-transparent dark:border-[#404040]"
                    : "text-[#475569] dark:text-[#a1a1aa] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] hover:text-[#08215c] dark:hover:text-[#f5f5f5]"
                )}
              >
                <Icon
                  className={cn(
                    "mr-3 h-4 w-4 shrink-0 transition-colors",
                    active ? "text-[#FFFFFF] dark:text-[#f47b32]" : "text-[#64748b] dark:text-[#888888] group-hover:text-[#08215c] dark:group-hover:text-[#f5f5f5]"
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{item.name}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* 3. Bottom Left Footer: User Account Profile */}
      <div className="p-3.5 border-t border-[#dbe3ef] dark:border-[#333333] bg-[#fafcff] dark:bg-[#181818] shrink-0">
        <div className="flex items-center justify-between gap-2.5">
          {/* Avatar with active green dot */}
          <div className="relative shrink-0">
            <div className="w-9 h-9 rounded-full bg-[#08215c] dark:bg-[#2c2c2c] text-white flex items-center justify-center text-xs font-bold ring-2 ring-[#e2e8f0] dark:ring-[#383838] shadow-xs">
              {user?.fullName ? user.fullName.split(' ').map(n => n[0]).slice(0, 2).join('') : 'RO'}
            </div>
            {/* Green active status dot */}
            <span
              className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#10b981] ring-2 ring-white dark:ring-[#181818]"
              title="Registry Officer Active"
            />
          </div>

          {/* User Name & Role */}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#08215c] dark:text-[#f5f5f5] leading-tight truncate">
              {user?.fullName || 'Registry Official'}
            </p>
            <p className="text-[10px] text-[#64748b] dark:text-[#a1a1aa] leading-tight mt-0.5 font-medium truncate">
              {getInstitutionalTitle(user?.role)}
            </p>
          </div>

          {/* Logout / Sign-out Button */}
          <button
            type="button"
            onClick={logout}
            title="Sign out of registry"
            className="p-1.5 text-[#94a3b8] dark:text-[#888888] hover:text-[#dc2626] dark:hover:text-[#f87171] hover:bg-[#fee2e2] dark:hover:bg-[#3d1818] rounded-[6px] transition-colors shrink-0 cursor-pointer"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
