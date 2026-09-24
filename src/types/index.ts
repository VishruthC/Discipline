export type UserRole = 'STUDENT' | 'FACULTY' | 'COMMITTEE' | 'ADMIN';

export type CaseStatus = 
  | 'REPORTED'
  | 'AWAITING_STUDENT_RESPONSE'
  | 'STUDENT_RESPONSE_SUBMITTED'
  | 'COMMITTEE_REVIEW'
  | 'ACTION_ASSIGNED'
  | 'RESOLVED'
  | 'REJECTED'
  | 'WITHDRAWN';

export type SeverityLevel = 'MINOR' | 'MODERATE' | 'MAJOR' | 'CRITICAL';

export interface User {
  id: string;
  role: UserRole;
  email: string;
  fullName: string;
  identifier?: string;
  departmentId?: string;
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
  location?: string;
  description: string;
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
