# College Discipline Monitoring System (CDMS) - Architecture

## 1. System Overview
The College Discipline Monitoring System (CDMS) is a secure, cloud-ready web application designed with a robust Client-Server architecture.

```text
                    ┌──────────────────┐
                    │ USERS (Students, │
                    │ Faculty, Comm.,  │
                    │ Administrators)  │
                    └────────┬─────────┘
                             │ HTTPS / TLS
                    ┌────────▼─────────┐
                    │                  │
                    │   WEB FRONTEND   │
                    │ (React / Vite)   │
                    └────────┬─────────┘
                             │ REST / JSON
          ┌──────────────────▼──────────────────┐
          │            BACKEND / API            │
          │             (Express)               │
          │                                     │
          │ Auth │ Cases │ Reports │ Actions    │
          │ Notifications │ Analytics │ Audit   │
          └───────────────┬─────────────────────┘
                          │ DB Driver / Storage SDK
              ┌───────────┴────────────┐
              │                        │
      ┌───────▼────────┐      ┌────────▼────────┐
      │   PostgreSQL   │      │    Storage      │
      │    (Supabase)  │      │   (Supabase)    │
      └────────────────┘      └─────────────────┘
```

## 2. Architectural Principles
* **Security by default:** All endpoints and data access methods must require authentication and authorization.
* **Least privilege:** Users are only granted the minimum permissions necessary to perform their roles.
* **Database-enforced access control:** Authorization must be enforced at the database level using Row Level Security (RLS) to prevent data leaks.
* **Separation of concerns:** Clear boundaries between frontend UI, backend business logic, and database layer.
* **Configurable institutional policies:** Workflows, categories, and actions should be configurable by Admins, not hardcoded.
* **Auditability:** Every significant state change must be immutably logged.
* **Data minimization:** Collect and display only the data necessary for the disciplinary process.

## 3. Role Architecture
* **Student:** Subjects of the discipline process. Can only access cases where they are the accused. Can submit explanations and upload evidence but cannot modify reports or decisions.
* **Faculty:** Initiators of the discipline process. Can create cases and view reports they have submitted. Cannot view unrelated cases or assign final actions unless explicitly authorized.
* **Discipline Committee:** Adjudicators. Can access cases assigned to them, review evidence from both sides, add internal notes, schedule hearings, and assign final disciplinary actions.
* **Administrator:** System maintainers. Manage users, taxonomies (categories, actions), and system configurations. Can view system-wide analytics and audit logs.

## 4. Case Architecture
Central lifecycle of a disciplinary case:
```text
Report
 ↓
Case Creation (State: REPORTED)
 ↓
Student Notification
 ↓
Student Response (State: AWAITING_STUDENT_RESPONSE -> STUDENT_RESPONSE_SUBMITTED)
 ↓
Committee Review (State: COMMITTEE_REVIEW)
 ↓
Decision
 ↓
Action (State: ACTION_ASSIGNED)
 ↓
Resolution (State: RESOLVED)
```
*Transitions:*
* `REPORTED` -> `REJECTED` / `WITHDRAWN` (if invalid or dismissed early)
* `REPORTED` -> `AWAITING_STUDENT_RESPONSE`
* `AWAITING_STUDENT_RESPONSE` -> `STUDENT_RESPONSE_SUBMITTED`
* `STUDENT_RESPONSE_SUBMITTED` -> `COMMITTEE_REVIEW`
* `COMMITTEE_REVIEW` -> `ACTION_ASSIGNED`
* `ACTION_ASSIGNED` -> `RESOLVED`

## 5. Application Modules
* **Authentication:** Handles user login, session management, and role assignment. (Users: All)
* **User Management:** CRUD operations for Students, Faculty, Committee members. (Users: Admin)
* **Violation Reporting:** Form for faculty to report incidents with categories and evidence. (Users: Faculty)
* **Student Response:** Interface for students to read allegations and submit explanations. (Users: Student)
* **Case Management:** Core workflow engine transitioning cases between states. (Users: System, Committee)
* **Evidence Management:** Secure upload, storage, and retrieval of case files. (Users: Student, Faculty, Committee)
* **Hearing Management:** Scheduling and documenting formal disciplinary hearings. (Users: Committee)
* **Notifications:** Alerts for status changes and deadlines. (Users: All)
* **Analytics:** High-level metrics and dashboards. (Users: Committee, Admin)
* **Audit Logs:** Immutable record of all system actions. (Users: Admin)
* **Administration:** Configuration of categories, actions, severities. (Users: Admin)

## 6. Data Flow
*Reporting Flow:*
```text
Faculty -> Violation Form -> API -> Case Creation -> Database -> Notification Service -> Student
```
*Response Flow:*
```text
Student -> Explanation Form & Evidence Upload -> API -> Database & Storage -> Notification Service -> Committee
```
*Adjudication Flow:*
```text
Committee -> Case Review -> Internal Notes -> Action Assignment -> API -> Database -> Notification Service -> Student
```

## 7. Security Architecture
* **Authentication:** Handled via secure token-based authentication (e.g., Supabase Auth).
* **Authorization:** Verified on every API request via middleware checking the user's role and resource ownership.
* **RLS:** PostgreSQL Row Level Security ensures database queries inherently filter out unauthorized records.
* **Secure APIs:** All API routes are protected and validate inputs.
* **Storage Access:** Storage buckets use signed URLs or direct RLS policies to restrict evidence access to the case's reporter, student, and committee.
* **Audit Logging:** System automatically inserts records into an `audit_logs` table for case transitions and evidence access.
* **Input Validation:** Strict server-side validation for all incoming data payloads to prevent SQL injection and XSS.

## 8. Deployment Architecture
* **Frontend Hosting:** Cloud Run / Vercel (React Vite SPA).
* **Backend Hosting:** Cloud Run (Express Node.js API).
* **Database:** Managed PostgreSQL (Supabase / Cloud SQL).
* **Storage:** Managed Object Storage (Supabase Storage / GCS).
* **Environment Variables:** Secrets managed via secure platform injection (e.g., AI Studio Secrets).
