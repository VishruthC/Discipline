import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { LogOut, Bell, Menu } from 'lucide-react';
import { Button } from '../ui/button';

interface HeaderProps {
  onMenuClick: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const { user, logout } = useAuth();
  const { togglePanel, isOpen, unreadCount, isAllowedRole } = useNotifications();

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-6">
      <div className="flex flex-1 items-center">
        <Button variant="ghost" size="icon" className="lg:hidden mr-2 -ml-2" onClick={onMenuClick}>
          <Menu className="h-5 w-5" />
        </Button>
      </div>
      
      <div className="flex items-center space-x-2">
        {/* Live Notification Bell - Strictly hidden from students; visible only to faculty, committee, and admin */}
        {isAllowedRole && (
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={togglePanel}
            aria-label={unreadCount > 0 ? `${unreadCount} unread disciplinary notifications` : 'Disciplinary notifications'}
            title="Institutional Notifications"
            className={`relative transition-colors ${
              isOpen ? 'bg-gray-100 text-gray-900' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            }`}
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
              </span>
            )}
          </Button>
        )}

        <Button 
          variant="ghost" 
          size="icon" 
          onClick={logout} 
          className="text-gray-500 hover:text-gray-900 hover:bg-gray-100"
          title="Sign Out"
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
};

