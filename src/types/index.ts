export type UserRole =
  | 'STUDENT'
  | 'FACULTY'
  | 'CLASS_TEACHER'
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
  // Class membership (Class Teacher role). classKey identifies the class and
  // academic year; classTeacher names the teacher accountable for the student.
  // Both are written by the class-assignment workflow, never by the reporter.
  classKey?: string;
  contact?: string;
  parentName?: string;
  parentContact?: string;
  status?: StudentStatus;
}

/**
 * One class in one academic year, and the Class Teacher assigned to it.
 * The document id IS the classKey, so a class can only be assigned once and
 * re-running an assignment updates that record instead of creating a twin.
 */
export interface ClassAssignment {
  id: string;
  classKey: string;
  department: string;
  semester: string;
  section: string;
  academicYear: string;
  label: string;
  teacherId: string;
  teacherIdentifier?: string;
  teacherName: string;
  assignedBy: string;
  assignedAt: string;
  /** Students linked at the time of the last assignment (advisory). */
  studentCount?: number;
}

/** Append-only observation a Class Teacher may add to a case about their student. */
export interface ClassTeacherObservation {
  id: string;
  caseId: string;
  authorId: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export interface ViolationCategory {
  id: string;
  name: string;
  description?: string;
  // Disabled categories are hidden from reporting forms but keep existing
  // incident records valid (cases store the category name alongside the id).
  disabled?: boolean;
}

/** A disciplinary action available to the Discipline Committee. */
export interface DisciplinaryActionType {
  id: string;
  name: string;
  description?: string;
  disabled?: boolean;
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

  // CLASS TEACHER
  // The student's Class Teacher, copied onto the case when the report is filed.
  // This is what lets a Class Teacher list only the cases concerning their own
  // students without ever seeing an unrelated class or a restricted record.
  classTeacherId?: string;
  // Observations appended by the Class Teacher. Append-only: the security rules
  // refuse any update that does not add exactly one entry, so the trail of
  // what was observed, by whom and when cannot be rewritten.
  followUpNotes?: ClassTeacherObservation[];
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
  caseId?: string;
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
  caseId?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}
