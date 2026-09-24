import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { 
  LayoutDashboard, 
  FileText, 
  Users, 
  Scale, 
  ShieldAlert, 
  ClipboardList 
} from 'lucide-react';
import { cn } from '../../lib/utils';

export const BottomNavigation: React.FC = () => {
  const { user } = useAuth();
  if (!user) return null;

  const getNavLinks = () => {
    switch (user.role) {
      case 'STUDENT':
        return [
          { name: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
          { name: 'My Cases', path: '/student/cases', icon: FileText },
        ];
      case 'FACULTY':
        return [
          { name: 'Dashboard', path: '/faculty/dashboard', icon: LayoutDashboard },
          { name: 'Cite Violation', path: '/faculty/report', icon: ShieldAlert },
          { name: 'Reports', path: '/faculty/reports', icon: FileText },
        ];
      case 'COMMITTEE':
        return [
          { name: 'Dashboard', path: '/committee/dashboard', icon: LayoutDashboard },
          { name: 'Case Queue', path: '/committee/queue', icon: ClipboardList },
          { name: 'Hearings', path: '/committee/queue', icon: Scale },
          { name: 'Analytics', path: '/committee/analytics', icon: FileText },
        ];
      case 'ADMIN':
      default:
        return [
          { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
          { name: 'Reports', path: '/committee/queue', icon: FileText },
          { name: 'Students', path: '/admin/users', icon: Users },
          { name: 'Hearings', path: '/committee/dashboard', icon: Scale },
        ];
    }
  };

  const links = getNavLinks();

  return (
    <nav
      aria-label="Mobile Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#dbe3ef] shadow-[0_-2px_10px_rgba(7,33,88,0.06)] px-2 py-1.5 flex items-center justify-around"
    >
      {links.map((link) => {
        const Icon = link.icon;
        return (
          <NavLink
            key={link.name}
            to={link.path}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center justify-center py-1 px-3 rounded-[8px] transition-colors min-w-[64px]",
                isActive
                  ? "text-[#f47b32] font-semibold"
                  : "text-[#64748b] hover:text-[#08215c]"
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={cn(
                    "w-5 h-5 transition-transform",
                    isActive ? "text-[#f47b32] scale-110" : "text-[#64748b]"
                  )}
                />
                <span className="text-[10px] mt-0.5 tracking-tight truncate">
                  {link.name}
                </span>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#f47b32] mt-0.5" />
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
};
