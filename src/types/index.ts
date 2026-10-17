export type UserRole =
  | 'STUDENT'
  | 'FACULTY'
  | 'HOD'
  | 'PRINCIPAL'
  | 'COUNSELLOR'
  | 'COMMITTEE'
  | 'ADMIN';

export type CaseStatus =
  | 'REPORTED'
  | 'HOD_REVIEW'
  | 'AWAITING_STUDENT_RESPONSE'
  | 'STUDENT_RESPONSE_SUBMITTED'
  | 'COMMITTEE_REVIEW'
  | 'ACTION_ASSIGNED'
  | 'RESOLVED'
  | 'REJECTED'
  | 'WITHDRAWN';

export type SeverityLevel = 'MINOR' | 'MODERATE' | 'MAJOR' | 'CRITICAL';

export type StudentStatus = 'ACTIVE' | 'ON_LEAVE' | 'GRADUATED';

export interface User {
  id: string;
  role: UserRole;
  email: string;
  fullName: string;
  identifier?: string;
  departmentId?: string;
  // Student & parent record (Requirement 3A)
  section?: string;
  classTeacher?: string;
  contact?: string;
  parentName?: string;
  parentContact?: string;
  status?: StudentStatus;
}

export interface ViolationCategory {
  id: string;
  name: string;
  description?: string;
}

export interface Evidence {
  id: string;
  caseId: string;
  uploadedBy: string;
  fileUrl: string;
  fileType: string;
  context: 'REPORT' | 'RESPONSE' | 'COMMITTEE';
  createdAt: string;
  fileName: string;
}

export interface StudentResponse {
  id: string;
  caseId: string;
  explanation: string;
  submittedAt: string;
}

export interface DisciplinaryAction {
  id: string;
  caseId: string;
  actionTypeId: string;
  actionTypeName: string;
  assignedBy: string;
  deadline?: string;
  completedAt?: string;
  remarks?: string;
  createdAt: string;
}

export interface Case {
  id: string;
  studentId: string;
  reportedBy: string;
  categoryId: string;
  categoryName: string;
  severity: SeverityLevel;
  status: CaseStatus;
  incidentDate: string;
  incidentTime?: string;
  location?: string;
  description: string;
  witness?: string;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;

  // Relations for frontend convenience
  studentName?: string;
  reporterName?: string;
  usn?: string;
  department?: string;
  semester?: string;
  violationClass?: string;
  violationTone?: 'orange' | 'purple' | 'red' | 'blue' | 'gray';
  locationDetail?: string;
  repeatViolator?: boolean;
  guardianNotified?: boolean;
  guardianStatus?: 'completed' | 'pending' | 'acknowledged';
  hearingScheduled?: string;
  hearingRoom?: string;
  hearingOfficer?: string;
  evidence?: Evidence[];
  studentResponse?: StudentResponse;
  disciplinaryAction?: DisciplinaryAction;
}

// ── COUNSELLING MANAGEMENT (Requirement 8) ──────────────────────────
export type CounsellingStatus = 'ONGOING' | 'COMPLETED';

export interface CounsellingRecord {
  id: string;
  studentUsn: string;
  studentName: string;
  counsellor: string;
  counsellingDate: string;
  reason: string;
  discussionSummary?: string;
  advice?: string;
  followUpDate?: string;
  status: CounsellingStatus;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

// ── PARENT MEETING MANAGEMENT (Requirement 7) ───────────────────────
export interface ParentMeeting {
  id: string;
  studentUsn: string;
  studentName: string;
  parentName: string;
  issue: string;
  dateContacted?: string;
  meetingDate?: string;
  parentAttended?: boolean;
  discussion?: string;
  actionTaken?: string;
  followUpDate?: string;
  remarks?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}
