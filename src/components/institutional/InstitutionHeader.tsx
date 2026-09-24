import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Search, Bell, Menu, Moon, Sun } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useNavigate } from 'react-router-dom';

interface InstitutionHeaderProps {
  onMenuClick?: () => void;
  className?: string;
}

export const InstitutionHeader: React.FC<InstitutionHeaderProps> = ({
  onMenuClick,
  className,
}) => {
  const { user } = useAuth();
  const { togglePanel, isOpen, unreadCount, isAllowedRole } = useNotifications();
  const { isDark, toggleTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (user?.role === 'COMMITTEE') {
      navigate(`/committee/queue?q=${encodeURIComponent(searchQuery.trim())}`);
    } else if (user?.role === 'FACULTY') {
      navigate(`/faculty/reports?q=${encodeURIComponent(searchQuery.trim())}`);
    } else if (user?.role === 'STUDENT') {
      navigate(`/student/cases?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate(`/admin/users?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header
      className={cn(
        "h-16 px-4 sm:px-6 bg-white dark:bg-[#1e1e1e] border-b border-[#dbe3ef] dark:border-[#333333] flex items-center justify-between gap-4 sticky top-0 z-30 shrink-0 transition-colors",
        className
      )}
    >
      {/* Left: Mobile Menu & Search Input */}
      <div className="flex items-center gap-3 flex-1 max-w-2xl">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            className="lg:hidden p-1.5 rounded-[6px] text-[#08215c] dark:text-[#93c5fd] hover:bg-[#eef4ff] dark:hover:bg-[#282828] transition-colors"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        {/* Search Bar */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#64748b] dark:text-[#888888] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student ID, incident citation, hall..."
            className="w-full h-9 pl-9 pr-3 text-xs bg-[#f0f4fd] dark:bg-[#282828] hover:bg-[#eaf1fc] dark:hover:bg-[#2d2d2d] focus:bg-white dark:focus:bg-[#222222] text-[#08215c] dark:text-[#f5f5f5] placeholder-[#64748b] dark:placeholder-[#888888] rounded-[6px] border border-transparent focus:border-[#2563eb] dark:focus:border-[#3b82f6] outline-none transition-all"
          />
        </form>
      </div>

      {/* Right: Theme Toggle & Notifications */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Visual Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          className="p-2 rounded-[6px] text-[#556987] dark:text-[#a1a1aa] hover:text-[#08215c] dark:hover:text-[#f5f5f5] hover:bg-[#f0f4fd] dark:hover:bg-[#282828] transition-colors cursor-pointer"
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-[#f47b32]" />
          ) : (
            <Moon className="w-4 h-4 text-[#556987]" />
          )}
        </button>

        {/* Notification Bell (Restricted to Faculty, Committee, Admin per rules) */}
        {isAllowedRole && (
          <button
            type="button"
            onClick={togglePanel}
            aria-label={unreadCount > 0 ? `${unreadCount} unread institutional notifications` : 'Notifications'}
            title="Institutional Notifications"
            className={cn(
              "relative p-2 rounded-[6px] transition-colors cursor-pointer",
              isOpen 
                ? "bg-[#eef4ff] dark:bg-[#2a2a2a] text-[#08215c] dark:text-[#93c5fd]" 
                : "text-[#556987] dark:text-[#a1a1aa] hover:text-[#08215c] dark:hover:text-[#f5f5f5] hover:bg-[#f0f4fd] dark:hover:bg-[#282828]"
            )}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#f47b32] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#f47b32]"></span>
              </span>
            )}
          </button>
        )}
      </div>
    </header>
  );
};
