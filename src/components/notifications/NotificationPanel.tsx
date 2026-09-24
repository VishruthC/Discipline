import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { 
  X, 
  CheckCheck, 
  FileText, 
  MessageSquare, 
  Scale, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  ShieldAlert, 
  ExternalLink, 
  Trash2,
  BellRing
} from 'lucide-react';
import { useNotifications } from '../../contexts/NotificationContext';
import { AppNotification, NotificationCategory, NotificationSeverity } from '../../types/notification';

export const NotificationPanel: React.FC = () => {
  const {
    notifications,
    unreadCount,
    isOpen,
    closePanel,
    markAsRead,
    markAllAsRead,
    clearNotification,
    isAllowedRole,
    filter,
    setFilter,
  } = useNotifications();

  const navigate = useNavigate();

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        closePanel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closePanel]);

  // Strict role security: Never render for students or unauthenticated users
  if (!isAllowedRole) {
    return null;
  }

  const handleNotificationClick = (notification: AppNotification) => {
    markAsRead(notification.id);
    if (notification.link) {
      closePanel();
      navigate(notification.link);
    }
  };

  const getCategoryIcon = (category: NotificationCategory) => {
    switch (category) {
      case 'NEW_INCIDENT':
        return <FileText className="w-4 h-4 text-gray-700 dark:text-[#93c5fd]" />;
      case 'STUDENT_RESPONSE':
        return <MessageSquare className="w-4 h-4 text-gray-700 dark:text-[#93c5fd]" />;
      case 'HEARING_SCHEDULED':
      case 'COMMITTEE_REVIEW':
        return <Scale className="w-4 h-4 text-gray-700 dark:text-[#93c5fd]" />;
      case 'DECISION_RENDERED':
      case 'ACTION_PENDING':
        return <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />;
      case 'DEADLINE_OVERDUE':
        return <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case 'SYSTEM_ALERT':
      default:
        return <ShieldAlert className="w-4 h-4 text-gray-700 dark:text-[#93c5fd]" />;
    }
  };

  const getCategoryLabel = (category: NotificationCategory) => {
    switch (category) {
      case 'NEW_INCIDENT':
        return 'Incident Report';
      case 'STUDENT_RESPONSE':
        return 'Student Response';
      case 'HEARING_SCHEDULED':
        return 'Hearing Review';
      case 'COMMITTEE_REVIEW':
        return 'In Review';
      case 'DECISION_RENDERED':
        return 'Decision Finalized';
      case 'ACTION_PENDING':
        return 'Sanction Assigned';
      case 'DEADLINE_OVERDUE':
        return 'Pending Response';
      case 'SYSTEM_ALERT':
      default:
        return 'System Alert';
    }
  };

  const getSeverityBadge = (severity: NotificationSeverity) => {
    switch (severity) {
      case 'CRITICAL':
        return (
          <span className="inline-flex items-center text-[10px] font-semibold uppercase tracking-wider text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 px-1.5 py-0.5 rounded">
            <AlertTriangle className="w-3 h-3 mr-0.5 text-red-600 dark:text-red-400" />
            Critical
          </span>
        );
      case 'HIGH':
        return (
          <span className="inline-flex items-center text-[10px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 px-1.5 py-0.5 rounded">
            High
          </span>
        );
      case 'MEDIUM':
        return (
          <span className="inline-flex items-center text-[10px] font-semibold text-gray-700 dark:text-[#d4d4d8] bg-gray-100 dark:bg-[#282828] border border-gray-200 dark:border-[#383838] px-1.5 py-0.5 rounded">
            Standard
          </span>
        );
      case 'LOW':
      default:
        return null;
    }
  };

  const formatTimeAgo = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.max(1, Math.floor(diffMs / (1000 * 60)));

      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
      return 'Recent';
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div 
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="notification-panel-title"
        >
          {/* Subtle backdrop overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[2px]"
            onClick={closePanel}
            aria-hidden="true"
          />

          {/* Squeeze-out / Slide-in Drawer from the right */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 w-full max-w-md sm:w-[440px] bg-white dark:bg-[#1e1e1e] h-full shadow-2xl border-l border-gray-200 dark:border-[#333333] flex flex-col transition-colors"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-[#333333] bg-gray-50/50 dark:bg-[#252525]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded bg-gray-100 dark:bg-[#2c2c2c] border border-gray-200 dark:border-[#383838] flex items-center justify-center text-gray-800 dark:text-[#93c5fd]">
                  <BellRing className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 id="notification-panel-title" className="text-sm font-semibold text-gray-900 dark:text-[#f5f5f5]">
                      Disciplinary Activity
                    </h2>
                    <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Live Feed
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-[#a1a1aa]">
                    Staff & Committee Notification Feed
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    title="Mark all as read"
                    className="p-1.5 text-xs text-gray-600 dark:text-[#a1a1aa] hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#2c2c2c] rounded transition-colors flex items-center gap-1"
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span className="hidden sm:inline text-xs">Mark read</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={closePanel}
                  aria-label="Close notification panel"
                  className="p-1.5 text-gray-500 dark:text-[#a1a1aa] hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#2c2c2c] rounded transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex border-b border-gray-200 dark:border-[#333333] bg-white dark:bg-[#1e1e1e] px-5 py-2.5 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  filter === 'all'
                    ? 'bg-gray-900 dark:bg-[#333333] text-white border border-transparent dark:border-[#444444]'
                    : 'text-gray-600 dark:text-[#a1a1aa] hover:bg-gray-100 dark:hover:bg-[#282828]'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`px-2.5 py-1 rounded font-medium transition-colors flex items-center gap-1.5 ${
                  filter === 'unread'
                    ? 'bg-gray-900 dark:bg-[#333333] text-white border border-transparent dark:border-[#444444]'
                    : 'text-gray-600 dark:text-[#a1a1aa] hover:bg-gray-100 dark:hover:bg-[#282828]'
                }`}
              >
                Unread
                {unreadCount > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    filter === 'unread' ? 'bg-gray-700 text-white' : 'bg-gray-200 dark:bg-[#383838] text-gray-800 dark:text-[#f5f5f5]'
                  }`}>
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setFilter('action_required')}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  filter === 'action_required'
                    ? 'bg-gray-900 dark:bg-[#333333] text-white border border-transparent dark:border-[#444444]'
                    : 'text-gray-600 dark:text-[#a1a1aa] hover:bg-gray-100 dark:hover:bg-[#282828]'
                }`}
              >
                Requires Action
              </button>
            </div>

            {/* Notification List Body */}
            <div className="flex-1 overflow-y-auto divide-y divide-gray-100 dark:divide-[#2e2e2e] p-2 space-y-1">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center p-8 h-full space-y-3">
                  <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-[#282828] border border-gray-200 dark:border-[#383838] flex items-center justify-center text-gray-500 dark:text-[#a1a1aa]">
                    <CheckCircle2 className="w-5 h-5 text-gray-600 dark:text-[#a1a1aa]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-900 dark:text-[#f5f5f5]">All caught up</h3>
                    <p className="text-xs text-gray-500 dark:text-[#a1a1aa] mt-1 max-w-xs">
                      {filter === 'unread'
                        ? 'No unread notifications right now. Everything is reviewed.'
                        : filter === 'action_required'
                        ? 'No cases currently require immediate action or response.'
                        : 'No pending alerts or notifications logged for your role.'}
                    </p>
                  </div>
                </div>
              ) : (
                notifications.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleNotificationClick(item)}
                    className={`relative group rounded-md p-3.5 transition-colors cursor-pointer border ${
                      item.read
                        ? 'bg-white dark:bg-[#202020] border-transparent hover:bg-gray-50 dark:hover:bg-[#262626] hover:border-gray-200 dark:hover:border-[#333333]'
                        : 'bg-gray-50/70 dark:bg-[#252525] border-gray-200/80 dark:border-[#383838] hover:bg-gray-100/60 dark:hover:bg-[#2b2b2b]'
                    }`}
                  >
                    {/* Unread Indicator Bar */}
                    {!item.read && (
                      <span 
                        className="absolute left-1 top-4 bottom-4 w-1 bg-gray-900 dark:bg-[#3b82f6] rounded-full"
                        aria-hidden="true" 
                      />
                    )}

                    <div className="pl-1.5 flex items-start gap-3">
                      {/* Icon */}
                      <div className="w-7 h-7 rounded bg-white dark:bg-[#282828] border border-gray-200 dark:border-[#383838] flex items-center justify-center flex-shrink-0 mt-0.5 shadow-xs">
                        {getCategoryIcon(item.category)}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-medium text-gray-600 dark:text-[#a1a1aa]">
                              {getCategoryLabel(item.category)}
                            </span>
                            {getSeverityBadge(item.severity)}
                            {item.caseId && (
                              <span className="text-[10px] text-gray-500 dark:text-[#93c5fd] bg-gray-100 dark:bg-[#282828] border border-gray-200 dark:border-[#383838] px-1 rounded">
                                #{item.caseId.toUpperCase()}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-gray-500 dark:text-[#a1a1aa] whitespace-nowrap">
                            {formatTimeAgo(item.createdAt)}
                          </span>
                        </div>

                        <h4 className={`text-xs font-semibold leading-tight ${
                          item.read ? 'text-gray-800 dark:text-[#d4d4d8]' : 'text-gray-900 dark:text-[#f5f5f5] font-bold'
                        }`}>
                          {item.title}
                        </h4>

                        <p className="text-xs text-gray-600 dark:text-[#a1a1aa] leading-relaxed line-clamp-2">
                          {item.message}
                        </p>

                        {/* Action Link Footer */}
                        <div className="flex items-center justify-between pt-1 text-[11px]">
                          {item.link ? (
                            <span className="inline-flex items-center text-gray-900 dark:text-[#93c5fd] font-medium hover:underline">
                              Open Case <ExternalLink className="w-3 h-3 ml-1" />
                            </span>
                          ) : (
                            <span />
                          )}

                          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            {!item.read && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markAsRead(item.id);
                                }}
                                title="Mark as read"
                                className="text-gray-500 dark:text-[#a1a1aa] hover:text-gray-900 dark:hover:text-white"
                              >
                                Mark read
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                clearNotification(item.id);
                              }}
                              title="Dismiss notification"
                              className="text-gray-400 hover:text-red-600 dark:hover:text-red-400 p-0.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer info */}
            <div className="px-5 py-3 border-t border-gray-200 dark:border-[#333333] bg-gray-50 dark:bg-[#181818] text-[11px] text-gray-500 dark:text-[#a1a1aa] flex items-center justify-between">
              <span>Restricted institutional transmission</span>
              <span>Confidential</span>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
