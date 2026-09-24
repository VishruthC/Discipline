# College Discipline Monitoring System (CDMS) - Database Schema

## 1. Database Principles
* **Normalization:** Minimize redundancy.
* **Referential Integrity:** Enforced via Foreign Keys.
* **Security:** Enforced via Row Level Security (RLS).
* **Auditability:** Implemented via trigger-based or application-level insertions to `audit_logs`.
* **Soft Deletion:** Core records (users, cases) use `deleted_at` timestamps rather than hard deletion to preserve historical integrity.

## 2. Entity List
* `users`
* `departments`
* `courses`
* `violation_categories`
* `severity_levels`
* `action_types`
* `cases`
* `case_evidence`
* `student_responses`
* `committee_reviews`
* `disciplinary_actions`
* `hearings`
* `audit_logs`
* `notifications`

## 3. Table Specification

### `users`
Purpose: Central identity and role management.
* `id` (UUID, PK)
* `role` (Enum: STUDENT, FACULTY, COMMITTEE, ADMIN, Required)
* `email` (String, Unique, Required)
* `full_name` (String, Required)
* `identifier` (String, Optional) - Student/Faculty ID
* `department_id` (UUID, FK -> departments, Optional)
* `created_at` (Timestamp, Default now())
* `deleted_at` (Timestamp, Optional)

### `violation_categories`
Purpose: Configurable list of violations.
* `id` (UUID, PK)
* `name` (String, Required)
* `description` (Text, Optional)
* `is_active` (Boolean, Default true)

### `cases`
Purpose: Central entity tracking a disciplinary incident.
* `id` (UUID, PK)
* `student_id` (UUID, FK -> users, Required)
* `reported_by` (UUID, FK -> users, Required)
* `category_id` (UUID, FK -> violation_categories, Required)
* `severity` (Enum: MINOR, MODERATE, MAJOR, CRITICAL, Required)
* `status` (Enum: REPORTED, AWAITING_STUDENT_RESPONSE, STUDENT_RESPONSE_SUBMITTED, COMMITTEE_REVIEW, ACTION_ASSIGNED, RESOLVED, REJECTED, WITHDRAWN, Required)
* `incident_date` (Date, Required)
* `location` (String, Optional)
* `description` (Text, Required)
* `created_at` (Timestamp, Default now())
* `updated_at` (Timestamp, Default now())
* `resolved_at` (Timestamp, Optional)

### `student_responses`
Purpose: The student's official reply to a case.
* `id` (UUID, PK)
* `case_id` (UUID, FK -> cases, Unique, Required)
* `explanation` (Text, Required)
* `submitted_at` (Timestamp, Default now())

### `case_evidence`
Purpose: Metadata for uploaded files related to a case.
* `id` (UUID, PK)
* `case_id` (UUID, FK -> cases, Required)
* `uploaded_by` (UUID, FK -> users, Required)
* `file_url` (String, Required)
* `file_type` (String, Required)
* `context` (Enum: REPORT, RESPONSE, COMMITTEE, Required)
* `created_at` (Timestamp, Default now())

### `committee_reviews`
Purpose: Internal notes and assignment details.
* `id` (UUID, PK)
* `case_id` (UUID, FK -> cases, Required)
* `reviewer_id` (UUID, FK -> users, Required)
* `internal_notes` (Text, Optional)
* `created_at` (Timestamp, Default now())

### `disciplinary_actions`
Purpose: Final actions assigned to a case.
* `id` (UUID, PK)
* `case_id` (UUID, FK -> cases, Required)
* `action_type_id` (UUID, FK -> action_types, Required)
* `assigned_by` (UUID, FK -> users, Required)
* `deadline` (Date, Optional)
* `completed_at` (Timestamp, Optional)
* `remarks` (Text, Optional)
* `created_at` (Timestamp, Default now())

### `audit_logs`
Purpose: Immutable ledger of system events.
* `id` (UUID, PK)
* `actor_id` (UUID, FK -> users, Required)
* `action` (String, Required)
* `case_id` (UUID, FK -> cases, Optional)
* `metadata` (JSONB, Optional)
* `created_at` (Timestamp, Default now())

## 4. Relationships
* Student (1) --- (<) Cases (Subject)
* Faculty (1) --- (<) Cases (Reporter)
* Case (1) --- (<) Evidence
* Case (1) --- (1) Student Response
* Case (1) --- (<) Committee Reviews
* Case (1) --- (<) Disciplinary Actions
* Case (1) --- (<) Audit Logs

## 5. ER Diagram
```mermaid
erDiagram
    USERS ||--o{ CASES : "subject (student_id)"
    USERS ||--o{ CASES : "reporter (reported_by)"
    VIOLATION_CATEGORIES ||--o{ CASES : "categorizes"
    CASES ||--o| STUDENT_RESPONSES : "has"
    CASES ||--o{ CASE_EVIDENCE : "has"
    CASES ||--o{ COMMITTEE_REVIEWS : "reviewed_in"
    CASES ||--o{ DISCIPLINARY_ACTIONS : "results_in"
    CASES ||--o{ AUDIT_LOGS : "tracked_by"
    USERS ||--o{ AUDIT_LOGS : "performed_by"
```

## 6. Indexing Strategy
* `cases.student_id`: Optimize student dashboard queries.
* `cases.reported_by`: Optimize faculty dashboard queries.
* `cases.status`: Optimize committee queue filtering.
* `cases.category_id`: Optimize analytics aggregations.
* `audit_logs.case_id`: Optimize audit trail rendering for specific cases.

## 7. Row Level Security (RLS)
* **`cases`:**
  * Student: `SELECT` where `student_id = auth.uid()`.
  * Faculty: `SELECT` where `reported_by = auth.uid()`.
  * Committee/Admin: `SELECT` all.
* **`student_responses`:**
  * Student: `SELECT`, `INSERT` where `case.student_id = auth.uid()`.
  * Faculty: `SELECT` where `case.reported_by = auth.uid()` (if policy permits).
  * Committee: `SELECT` all.
* **`committee_reviews` (Internal Notes):**
  * Student/Faculty: NO ACCESS.
  * Committee/Admin: `SELECT`, `INSERT`, `UPDATE`.
* **`audit_logs`:**
  * Admin: `SELECT` all.
  * Others: NO ACCESS.

## 8. Storage Architecture
* **Bucket:** `evidence-bucket`
* **Path Structure:** `[case_id]/[context]/[uuid]-[filename]`
* **Allowed Types:** `image/jpeg`, `image/png`, `application/pdf`
* **Access Policy:** Direct RLS integration. Only Users with `SELECT` access to the parent `cases` record can download files. Uploads restricted to the current actor involved in the case phase.
