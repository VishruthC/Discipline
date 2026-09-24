# College Discipline Monitoring System (CDMS) - Testing Plan

## 1. Testing Objectives
Ensure the system securely and reliably manages the disciplinary process without exposing sensitive data, while maintaining a smooth user experience.

## 2. Testing Levels
* **Unit Testing:** Validate utility functions, data transformations, and isolated component rendering.
* **Integration Testing:** Verify API endpoints, database interactions, and middleware authorization checks.
* **End-to-End (E2E) Testing:** Simulate complete user journeys across multiple roles.

## 3. Critical E2E Workflow (The "Golden Path")
1. **Faculty Login:** Authenticate as Faculty.
2. **Create Report:** Fill out the Violation Form and upload a dummy image. Submit.
3. **Verify Creation:** Assert case appears in "My Reports" with status `REPORTED`.
4. **Student Login:** Authenticate as the reported Student.
5. **View Case:** Open the specific case details.
6. **Submit Response:** Enter explanation and submit.
7. **Committee Login:** Authenticate as Committee Member.
8. **Review Case:** Locate the case in the queue (status should be `STUDENT_RESPONSE_SUBMITTED`).
9. **Assign Action:** Add internal note, assign a "Written Warning", and resolve the case.
10. **Student Verification:** Student logs in, sees case is `RESOLVED` and views the assigned action.

## 4. RBAC Testing
* **Test:** Student attempts to GET `/api/cases/:id` for a case belonging to another student. **Expect:** 404/403.
* **Test:** Faculty attempts to POST to `/api/cases/:id/action`. **Expect:** 403.
* **Test:** Student attempts to GET `/api/cases/:id/committee_notes`. **Expect:** 403.

## 5. RLS Testing (Database Layer)
* Execute direct SQL queries simulating a Student JWT. Verify that `SELECT * FROM cases;` only returns cases where `student_id` matches the JWT subject.
* Execute direct SQL queries simulating a Student JWT. Verify that `SELECT * FROM committee_reviews;` returns 0 rows.

## 6. Case State Testing
* **Test:** Attempt to transition a case directly from `REPORTED` to `RESOLVED` without administrative override. **Expect:** Validation error.
* **Test:** Student attempts to submit a response when case status is `RESOLVED`. **Expect:** Validation error / Button disabled.

## 7. Evidence Testing
* **Test:** Upload a `.exe` file. **Expect:** Client and Server rejection.
* **Test:** Upload a 20MB file. **Expect:** Rejection (Size limit).
* **Test:** Student B attempts to download Student A's evidence using the direct URL. **Expect:** 403 Forbidden.

## 8. Security Testing
* Verify JWTs expire correctly.
* Ensure SQL injection prevention (using parameterized queries/ORM).
* Verify Cross-Site Scripting (XSS) prevention by injecting `<script>` tags into the explanation field and ensuring it renders safely.

## 9. UI Testing
* Verify responsive layout on mobile viewport (e.g., 375px width).
* Verify DataTables scroll horizontally if necessary on small screens.
* Verify empty states render correctly when a student has 0 cases.

## 10. Acceptance Criteria
* The MVP is considered complete ONLY when the Critical E2E Workflow passes consistently and all RBAC tests confirm data isolation.
