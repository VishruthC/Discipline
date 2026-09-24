# College Discipline Monitoring System (CDMS) - UI/UX Specification

## 1. Design Direction
* **Aesthetic:** Clean, professional, administrative.
* **Color Palette:** High-contrast neutral backgrounds (white/light gray) with primary brand color (e.g., deep blue) for actions.
* **Status Colors:**
  * Pending/Awaiting: Yellow/Orange
  * Under Review: Blue
  * Resolved/Closed: Green
  * Rejected/Withdrawn: Gray
* **Avoid:** Excessive gradients, glassmorphism, floating decorative elements, fake metrics.
* **Prioritize:** Data density, legible typography, clear table layouts, and obvious primary calls to action.

## 2. Navigation Architecture
* **Student:**
  * Dashboard (Overview & Pending Actions)
  * My Cases (List)
  * Notifications
  * Profile
* **Faculty:**
  * Dashboard (Overview)
  * Report Violation (Primary Action)
  * My Reports (List)
  * Notifications
  * Profile
* **Committee:**
  * Dashboard (Queue Overview)
  * Case Queue (List with advanced filters)
  * Analytics
  * Notifications
  * Profile
* **Admin:**
  * Dashboard (System Metrics)
  * User Management
  * Settings (Taxonomies, Categories, Actions)
  * Audit Logs

## 3. Screen Specification (Selected Key Screens)

### Student: Case Details & Response
* **Purpose:** Allow student to understand the allegation and submit their defense.
* **Main Components:**
  * Case Header (Status Badge, ID, Category)
  * Faculty Report Readout (Read-only description and evidence)
  * Submission Form (Textarea for explanation, File uploader for evidence)
  * Disciplinary Action Readout (Visible only if state == `ACTION_ASSIGNED` or `RESOLVED`)
* **State Management:** Once submitted, the form becomes read-only text.

### Faculty: Report Violation
* **Purpose:** Simple form to initiate a case.
* **Main Components:**
  * Student Search/Select (Combobox)
  * Date/Time pickers
  * Category Select (Dropdown)
  * Severity Select (Radio buttons)
  * Description (Textarea)
  * Evidence (File uploader)
  * Submit Button

### Committee: Case Review
* **Purpose:** Central command center for adjudicating a case.
* **Main Components:**
  * Split View or Tabs:
    * Left/Tab 1: Incident Report (Faculty)
    * Right/Tab 2: Student Response
  * Internal Notes Panel (Private to committee)
  * Action Assignment Modal (Triggered by "Assign Action" button)
* **Primary Actions:** "Request Info", "Assign Action", "Resolve Case".

## 4. Component System
* **`StatusBadge`**: Small pill with dynamic color mapping based on case status.
* **`EvidenceUploader`**: Drag-and-drop zone with file size/type validation and progress indicators.
* **`Timeline`**: Vertical list of case lifecycle events (Reported -> Responded -> Action Assigned).
* **`DataTable`**: Reusable table component with sorting, pagination, and filtering.

## 5. Form UX
* **Validation:** Real-time client-side validation (e.g., required fields, max length) paired with strict server-side validation.
* **Feedback:** Toast notifications for success/error upon submission.
* **Protection:** Prevent double-submission via button disabling and loading spinners.
* **Confirmation:** Destructive or final actions (e.g., "Resolve Case") require a confirmation dialog.

## 6. Accessibility
* **Keyboard Navigation:** All interactive elements must be focusable.
* **Contrast:** Text contrast ratios must meet WCAG 2.1 AA standards (minimum 4.5:1 for normal text).
* **Screen Readers:** ARIA labels on icon buttons and complex interactive components.
* **Forms:** Explicit `<label>` associations for all inputs.
