# IMPLEMENTATION READINESS AUDIT

## 1. Existing Project
- **Frontend Framework:** React 19 + Vite (TypeScript).
- **Backend Framework:** Express is installed via `package.json`, but no entry point (e.g., `server.ts`) exists yet.
- **Database:** None configured.
- **Authentication:** None configured.
- **Routing:** No router implemented (just a blank `App.tsx`).
- **Styling:** Tailwind CSS v4 is configured and working.
- **Dependencies:** Motion, Lucide-React, React, Express, @google/genai.

## 2. Missing Infrastructure
- Backend entry point (`server.ts`) and Vite middleware integration.
- Database provisioning (Cloud SQL / PostgreSQL).
- ORM Setup (Drizzle ORM).
- Authentication implementation (Firebase Auth).
- Storage buckets for evidence upload (Supabase/Firebase Storage).
- React Router for frontend routing.

## 3. Architecture
The architecture will follow a full-stack Client-Server model:
- **Frontend:** React SPA built with Vite, utilizing Tailwind for styling and React Router for navigation.
- **Backend:** Express API mounted alongside Vite middleware in development (and serving static files in production).
- **Database:** PostgreSQL (Cloud SQL via Drizzle ORM).
- **Authentication:** Firebase Authentication (JWT verification in Express middleware).
- **Storage:** Firebase Storage (or similar secure bucket) for handling evidence uploads.

## 4. Database
- **Current State:** No database exists.
- **Required Changes:** 
  1. Provision Cloud SQL (PostgreSQL).
  2. Install Drizzle ORM and `pg` driver.
  3. Define schema in `src/db/schema.ts` according to `DATABASE_SCHEMA.md`.
  4. Run migrations using `drizzle-kit`.

## 5. Authentication
- **Current State:** None.
- **Required Implementation:**
  1. Setup Google OAuth via Firebase Auth (using `set_up_oauth` / `firebase-applet-config.json`).
  2. Implement client-side Google Login.
  3. Implement Express middleware to verify Firebase ID tokens.
  4. Synchronize authenticated users into the `users` table via `uid`.

## 6. RBAC
- **Current State:** None.
- **Required Implementation:**
  1. Users table will store the `role` enum (`STUDENT`, `FACULTY`, `COMMITTEE`, `ADMIN`).
  2. Backend routes will enforce authorization by checking the `req.user.uid`, looking up their role in the DB, and validating resource ownership against the `RBAC.md` matrix.
  3. Drizzle queries will inherently filter out unauthorized records.

## 7. Frontend
- **Current State:** Empty `App.tsx` and `index.html`.
- **Required Work:**
  1. Set up React Router with protected routes.
  2. Create standard layout shell (Sidebar/Header).
  3. Implement reusable UI components (Buttons, Badges, Modals, Forms).
  4. Build Role-specific dashboards and views.

## 8. Backend
- **Current State:** Express package exists, but no server code.
- **Required Work:**
  1. Create `server.ts` with API route separation.
  2. Add Express middleware for auth (`requireAuth`).
  3. Create controllers for Cases, Reports, Responses, Actions, and Analytics.
  4. Implement secure file upload handlers.

## 9. Dependencies
- **Existing:** `react`, `express`, `tailwindcss`, `vite`, `lucide-react`.
- **To Add:** 
  - `react-router` (or `react-router-dom`)
  - `drizzle-orm`, `drizzle-kit`, `pg`, `@types/pg` (Database)
  - `firebase`, `firebase-admin` (Auth)
  - `date-fns` (Date formatting)
  - `recharts` (Analytics)

## 10. Risks
- **Security:** Improper role checks on backend endpoints leading to unauthorized case access.
- **State Machine Integrity:** Allowing invalid case transitions. Will be mitigated by strict server-side validation.
- **File Uploads:** Ensuring malicious files aren't uploaded and that evidence is securely permissioned.

## 11. Implementation Order
1. **PHASE 1:** Database Provisioning and Schema setup (Cloud SQL + Drizzle).
2. **PHASE 2:** Authentication (Firebase Setup & Client/Server integration).
3. **PHASE 3:** RBAC & Backend Authorization middleware.
4. **PHASE 4:** Shared Frontend Shell (Layout, Routing, Components).
5. **PHASE 5:** Student Module.
6. **PHASE 6:** Faculty Module.
7. **PHASE 7:** Discipline Committee Module.
8. **PHASE 8:** Administrator Module.
9. **PHASE 9:** Notifications.
10. **PHASE 10:** Analytics + Reports.
11. **PHASE 11:** Audit System implementation.
12. **PHASE 12:** Testing & Security Review.
13. **PHASE 13:** Production Prep.
