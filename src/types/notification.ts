import { UserRole } from './index';

export type NotificationSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type NotificationCategory = 
  | 'NEW_INCIDENT'
  | 'STUDENT_RESPONSE'
  | 'HEARING_SCHEDULED'
  | 'COMMITTEE_REVIEW'
  | 'DECISION_RENDERED'
  | 'ACTION_PENDING'
  | 'DEADLINE_OVERDUE'
  | 'SYSTEM_ALERT';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string; // ISO string
  category: NotificationCategory;
  severity: NotificationSeverity;
  caseId?: string;
  studentName?: string;
  reporterName?: string;
  targetRoles: UserRole[]; // Explicitly for FACULTY, COMMITTEE, ADMIN only
  link?: string;
  read: boolean;
  requiresAction?: boolean;
}
