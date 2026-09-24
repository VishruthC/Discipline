# College Discipline Monitoring System (CDMS) - Development Rules

These rules constitute the permanent engineering rulebook for the project. All developers and AI agents must adhere to them.

## CORE RULES

**Rule 1 — Do Not Break Existing Functionality**
Never modify working functionality unnecessarily. Incremental changes are preferred.

**Rule 2 — Documentation Is the Source of Truth**
Before implementing a feature, consult `PRD.md`, `IMPLEMENTATION_PLAN.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `RBAC.md`, and `UI_UX_SPEC.md`.

**Rule 3 — Security Comes First**
Never bypass Authentication, Authorization, Row Level Security (RLS), or API validation.

**Rule 4 — Never Trust the Frontend**
Frontend UI restrictions (hiding buttons, disabling inputs) are for UX only. Real authorization must happen server-side/database-side.

**Rule 5 — Protect Student Data**
Never allow cross-student data access. `Student A` must never see `Student B`'s cases or evidence.

**Rule 6 — Protect Committee Notes**
Internal committee notes must be strictly isolated and never exposed to students or reporting faculty.

**Rule 7 — No Automatic Punishment**
The system may flag repeat violations, but it must not automatically determine guilt or assign disciplinary actions.

**Rule 8 — No Hardcoded Institutional Policies**
Violation categories, action types, and severities must be dynamic and configurable via the Admin interface.

**Rule 9 — No Fake Data in Production**
Demo/seed data must be clearly separated and never injected into production environments.

**Rule 10 — No Fake Metrics**
Never display fabricated statistics on dashboards. If analytics are not yet implemented, display an empty state or omit the component.

**Rule 11 — Audit Important Operations**
All state transitions, action assignments, and evidence interactions must produce audit records.

**Rule 12 — Preserve Case History**
Do not silently overwrite important disciplinary information. Use history tracking or soft-deletes where appropriate.

**Rule 13 — Validate File Uploads**
Never trust file extensions or client-side MIME types. Validate files securely on the server.

**Rule 14 — Do Not Add Dependencies Without Reason**
Avoid package bloat. Justify any new dependency.

**Rule 15 — Reuse Components**
Utilize existing UI components (e.g., `StatusBadge`, `DataTable`) before creating new ones.

**Rule 16 — Keep UI Consistent**
Follow the established `UI_UX_SPEC.md`. Avoid unilateral redesigns.

**Rule 17 — Handle All UI States**
Consider and implement Loading, Success, Empty, Error, Unauthorized, and Not Found states for every major view.

**Rule 18 — Never Expose Secrets**
Never commit API keys, service-role keys, passwords, or production credentials to the repository.

**Rule 19 — Database Changes Require Care**
Document and carefully migrate any schema changes.

**Rule 20 — Test Before Declaring Completion**
A feature is complete only when functional, authorized, error-handled, and existing functionality remains intact.

## AI CODING AGENT WORKFLOW

1. **READ:** Read relevant documentation and rules.
2. **UNDERSTAND:** Inspect existing implementation and file structure.
3. **PLAN:** Identify affected files and explain the approach.
4. **IMPLEMENT:** Execute the smallest safe change.
5. **TEST:** Verify functionality and constraints.
6. **REVIEW:** Ensure alignment with architectural principles.
7. **REPORT:** Document what changed and why.

## CHANGE MANAGEMENT
For major updates, document:
* What changed?
* Why?
* Files affected?
* Database affected?
* Security impact?
