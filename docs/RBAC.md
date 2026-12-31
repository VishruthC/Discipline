# College Discipline Monitoring System (CDMS) - Role-Based Access Control (RBAC)

## 1. Permission Matrix
| Permission                  | Student | Faculty | Class Teacher | Committee | Admin |
| --------------------------- | :-----: | :-----: | :-----------: | :-------: | :---: |
| `profile:read_own`          |    ✓    |    ✓    |       ✓       |     ✓     |   ✓   |
| `profile:update_own`        |    ✓    |    ✓    |       ✓       |     ✓     |   ✓   |
| `case:create`               |    ✗    |    ✓    |       ✓       |     ✓     |   ✓   |
| `case:read_own`             |    ✓    |    ✓    |       ✓       |     —     |   —   |
| `case:read_class`           |    ✗    |    ✗    |       ✓       |     ✓     |   ✓   |
| `case:read_all`             |    ✗    |    ✗    |       ✗       |     ✓     |   ✓   |
| `case:update_status`        |    ✗    |    ✗    |       ✗       |     ✓     |   ✓   |
| `case:add_observation`      |    ✗    |    ✗    |       ✓       |     —     |   —   |
| `response:create`           |    ✓    |    ✗    |       ✗       |     ✗     |   ✗   |
| `response:read`             |    ✓    | Limited |    Limited    |     ✓     |   ✓   |
| `evidence:upload`           | Limited | Limited |    Limited    |  Limited  |   ✓   |
| `evidence:read`             | Limited | Limited |    Limited    |     ✓     |   ✓   |
| `committee_notes:read`      |    ✗    |    ✗    |       ✗       |     ✓     |   ✓   |
| `committee_notes:write`     |    ✗    |    ✗    |       ✗       |     ✓     |   ✓   |
| `action:create`             |    ✗    |    ✗    |       ✗       |     ✓     |   ✓   |
| `taxonomy:manage`           |    ✗    |    ✗    |       ✗       |     ✗     |   ✓   |
| `class:assign`              |    ✗    |    ✗    |       ✗       |     ✗     |   ✓   |
| `user:manage`               |    ✗    |    ✗    |       ✗       |     ✗     |   ✓   |
| `audit:read`                |    ✗    |    ✗    |       ✗       |     ✗     |   ✓   |
| `analytics:read`            |    ✗    |    ✗    |       ✗       |     ✓     |   ✓   |

### Class Teacher (in detail)
A Class Teacher is staff, accountable for one or more classes in one academic year.

* **Sees only their own scope.** `class_assignments` where `teacherId` is theirs,
  students where `class_teacher` is theirs, and cases where `classTeacherId`
  is theirs. An unfiltered query over `cases` is refused by the engine.
* **Files reports.** `case:create` against any registered student, exactly as
  Faculty may.
* **Never decides.** `case:update_status`, `action:create` and
  `committee_notes:*` are unavailable to the role by construction.
* **Observes, never rewrites.** `case:add_observation` appends exactly one
  entry to `followUpNotes`. The rule compares the list size before and after,
  so an existing observation can be neither edited nor deleted, and no other
  field on the case is writable through this path. The trail therefore keeps
  who observed what, and when.
* **Not a monitor.** The role is deliberately absent from `isMonitor()` and
  `isCaseManager()`, so it gains no system-wide visibility.

### Reports (in detail)
The `/reports` module is available to HOD, Principal, Discipline Committee and
Admin. It contains ten named views:

1. Case Register
2. Department Workload
3. Overdue Follow-ups
4. Awaiting Student Response
5. Repeat Students
6. Incidents by Category
7. Incidents by Severity
8. Disciplinary Actions Issued
9. Parent Meeting Outcomes
10. Counselling Sessions

Each view is built from the records the signed-in role can already read; the
module adds no new data access. Snapshot views (workload, overdue follow-ups,
awaiting response) ignore the period filter and describe the current state.
Period filters use calendar days and exclude records with no usable date, which
the report footer states. CSV export contains exactly the rows on screen.

### Linked records
A parent meeting or counselling session may carry an optional `caseId` pointing
at the case that prompted it. The form only offers cases belonging to the
student on the record, and changing the student clears a mismatched link. The
record list shows the case reference (and a link where the role has a case
page); the Case Register and specialist reports expose the same reference.

## 2. Permission Naming
Permissions follow the `<resource>:<action>` convention.
* `case:create`, `case:read`, `case:update`, `case:resolve`
* `evidence:upload`, `evidence:read`, `evidence:delete`
* `response:create`, `response:read`
* `action:create`, `action:update`, `action:complete`
* `user:create`, `user:update`, `user:disable`
* `taxonomy:manage`, `settings:manage`, `audit:read`, `analytics:read`

## 3. Resource-Level Authorization vs Role-level
* **Role-level:** Determines if a user *can* perform an action generically (e.g., "Can this user report a violation?").
* **Resource-level:** Determines if a user can perform an action on a *specific record* (e.g., "Can this student read Case #102?"). A student has `case:read_own`, meaning they can read cases, but only where `student_id == their_id`.

## 4. Authorization Rules
* **Student:**
  * Can read `cases`, `student_responses`, `case_evidence`, `disciplinary_actions` ONLY IF `cases.student_id == auth.user.id`.
  * Cannot access `committee_reviews` under any circumstance.
* **Faculty:**
  * Can read `cases` ONLY IF `cases.reported_by == auth.user.id`.
* **Class Teacher:**
  * Can read `cases` ONLY IF `cases.class_teacher_id == auth.user.id` (their own students), or if they filed the report.
  * Can read `class_assignments` ONLY IF the assignment names them as teacher.
  * Can create cases. Cannot update a case except to append one observation to a case about their own student.
  * Has no access to `committee_reviews`, `disciplinary_actions` or `counselling_records`.
* **Committee:**
  * Can read all `cases`.
  * Can read/write `committee_reviews`.
  * Can write to `disciplinary_actions`.
* **Admin:**
  * Can manage all structural data (`users`, `violation_categories`, `action_types`).
  * Can read `audit_logs`.

## 5. Privileged Operations
Operations restricted strictly to Committee and Admins:
* Transitioning a case state out of `STUDENT_RESPONSE_SUBMITTED`.
* Creating records in `disciplinary_actions`.
* Viewing `audit_logs` (Admin only).
* Modifying system taxonomies (Admin only).

## 6. Authorization Failure Behavior
* **Missing Role Permission:** Return `403 Forbidden`.
* **Missing Resource Permission (IDOR attempt):** Return `404 Not Found` (to avoid leaking resource existence).
* **Unauthenticated:** Return `401 Unauthorized` and redirect to Login.
* **Deactivated User:** Reject all tokens, return `401 Unauthorized`.
