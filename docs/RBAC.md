# College Discipline Monitoring System (CDMS) - Role-Based Access Control (RBAC)

## 1. Permission Matrix
| Permission                  | Student | Faculty | Committee | Admin |
| --------------------------- | :-----: | :-----: | :-------: | :---: |
| `profile:read_own`          |    ✓    |    ✓    |     ✓     |   ✓   |
| `profile:update_own`        |    ✓    |    ✓    |     ✓     |   ✓   |
| `case:create`               |    ✗    |    ✓    |     ✓     |   ✓   |
| `case:read_own`             |    ✓    |    ✓    |     —     |   —   |
| `case:read_all`             |    ✗    |    ✗    |     ✓     |   ✓   |
| `case:update_status`        |    ✗    |    ✗    |     ✓     |   ✓   |
| `response:create`           |    ✓    |    ✗    |     ✗     |   ✗   |
| `response:read`             |    ✓    | Limited |     ✓     |   ✓   |
| `evidence:upload`           | Limited | Limited |  Limited  |   ✓   |
| `evidence:read`             | Limited | Limited |     ✓     |   ✓   |
| `committee_notes:read`      |    ✗    |    ✗    |     ✓     |   ✓   |
| `committee_notes:write`     |    ✗    |    ✗    |     ✓     |   ✓   |
| `action:create`             |    ✗    |    ✗    |     ✓     |   ✓   |
| `taxonomy:manage`           |    ✗    |    ✗    |     ✗     |   ✓   |
| `user:manage`               |    ✗    |    ✗    |     ✗     |   ✓   |
| `audit:read`                |    ✗    |    ✗    |     ✗     |   ✓   |
| `analytics:read`            |    ✗    |    ✗    |     ✓     |   ✓   |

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
