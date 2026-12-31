/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { AppLayout } from './components/layout/AppLayout';
import Login from './pages/auth/Login';
import NotFound from './pages/NotFound';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfUse from './pages/TermsOfUse';
import StudentDashboard from './pages/student/StudentDashboard';
import StudentCases from './pages/student/StudentCases';
import StudentCaseDetails from './pages/student/StudentCaseDetails';
import FacultyDashboard from './pages/faculty/FacultyDashboard';
import ReportViolation from './pages/faculty/ReportViolation';
import FacultyReports from './pages/faculty/FacultyReports';
import FacultyReportDetails from './pages/faculty/FacultyReportDetails';
import CommitteeDashboard from './pages/committee/CommitteeDashboard';
import CommitteeQueue from './pages/committee/CommitteeQueue';
import CommitteeCaseReview from './pages/committee/CommitteeCaseReview';
import CommitteeAnalytics from './pages/committee/CommitteeAnalytics';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';
import AdminSettings from './pages/admin/AdminSettings';
import HODDashboard from './pages/hod/HODDashboard';
import HODReview from './pages/hod/HODReview';
import PrincipalDashboard from './pages/principal/PrincipalDashboard';
import CounsellorDashboard from './pages/counsellor/CounsellorDashboard';
import CounsellorRecords from './pages/counsellor/CounsellorRecords';
import ParentMeetings from './pages/hod/ParentMeetings';
import Reports from './pages/reports/Reports';
import ClassTeacherDashboard from './pages/classteacher/ClassTeacherDashboard';
import { UserRole } from './types';

// Protected Route wrapper
function RoleRoute({ roles, children }: { roles: UserRole[], children: React.ReactNode }) {
  const { user, loading } = useAuth();
  
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={`/${user.role.toLowerCase()}`} replace />;
  
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <NotificationProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsOfUse />} />
              {/* Root always funnels through login, which bounces
                  authenticated users straight to their dashboard */}
              <Route path="/" element={<Navigate to="/login" replace />} />

              {/* Catch-all: unknown URLs get a real 404 with a way back.
                  Kept outside AppLayout so the auth gate can't swallow it —
                  logged-out visitors get "Return to sign in", logged-in
                  users get "Return to your dashboard". */}
              <Route path="*" element={<NotFound />} />
              
              <Route element={<AppLayout />}>
                {/* Student Routes */}
                <Route path="/student" element={
                  <RoleRoute roles={['STUDENT']}>
                    <StudentDashboard />
                  </RoleRoute>
                } />
                <Route path="/student/dashboard" element={
                  <RoleRoute roles={['STUDENT']}>
                    <StudentDashboard />
                  </RoleRoute>
                } />
                <Route path="/student/cases" element={
                  <RoleRoute roles={['STUDENT']}>
                    <StudentCases />
                  </RoleRoute>
                } />
                <Route path="/student/cases/*" element={
                  <RoleRoute roles={['STUDENT', 'ADMIN']}>
                    <StudentCaseDetails />
                  </RoleRoute>
                } />
                
                {/* Faculty Routes */}
                <Route path="/faculty" element={
                  <RoleRoute roles={['FACULTY']}>
                    <FacultyDashboard />
                  </RoleRoute>
                } />
                <Route path="/faculty/dashboard" element={
                  <RoleRoute roles={['FACULTY']}>
                    <FacultyDashboard />
                  </RoleRoute>
                } />
                <Route path="/faculty/report" element={
                  <RoleRoute roles={['FACULTY', 'CLASS_TEACHER', 'HOD', 'COMMITTEE', 'ADMIN']}>
                    <ReportViolation />
                  </RoleRoute>
                } />
                <Route path="/faculty/reports" element={
                  <RoleRoute roles={['FACULTY', 'HOD']}>
                    <FacultyReports />
                  </RoleRoute>
                } />
                <Route path="/faculty/reports/*" element={
                  <RoleRoute roles={['FACULTY', 'HOD', 'ADMIN']}>
                    <FacultyReportDetails />
                  </RoleRoute>
                } />

                {/* Class Teacher Routes — the post-login redirect resolves to
                    /classteacher, so both spellings are registered */}
                <Route path="/classteacher" element={
                  <RoleRoute roles={['CLASS_TEACHER']}>
                    <ClassTeacherDashboard />
                  </RoleRoute>
                } />
                <Route path="/classteacher/dashboard" element={
                  <RoleRoute roles={['CLASS_TEACHER']}>
                    <ClassTeacherDashboard />
                  </RoleRoute>
                } />
                <Route path="/class-teacher" element={
                  <RoleRoute roles={['CLASS_TEACHER']}>
                    <ClassTeacherDashboard />
                  </RoleRoute>
                } />

                {/* Committee Routes */}
                <Route path="/committee" element={
                  <RoleRoute roles={['COMMITTEE']}>
                    <CommitteeDashboard />
                  </RoleRoute>
                } />
                <Route path="/committee/dashboard" element={
                  <RoleRoute roles={['COMMITTEE']}>
                    <CommitteeDashboard />
                  </RoleRoute>
                } />
                <Route path="/committee/queue" element={
                  <RoleRoute roles={['COMMITTEE']}>
                    <CommitteeQueue />
                  </RoleRoute>
                } />
                <Route path="/committee/queue/*" element={
                  <RoleRoute roles={['COMMITTEE', 'ADMIN']}>
                    <CommitteeCaseReview />
                  </RoleRoute>
                } />
                <Route path="/committee/analytics" element={
                  <RoleRoute roles={['COMMITTEE', 'ADMIN']}>
                    <CommitteeAnalytics />
                  </RoleRoute>
                } />
                
                {/* Admin Routes */}
                <Route path="/admin" element={
                  <RoleRoute roles={['ADMIN']}>
                    <AdminDashboard />
                  </RoleRoute>
                } />
                <Route path="/admin/dashboard" element={
                  <RoleRoute roles={['ADMIN']}>
                    <AdminDashboard />
                  </RoleRoute>
                } />
                <Route path="/admin/users" element={
                  <RoleRoute roles={['ADMIN']}>
                    <AdminUsers />
                  </RoleRoute>
                } />
                <Route path="/admin/cases" element={
                  <RoleRoute roles={['ADMIN']}>
                    <CommitteeQueue />
                  </RoleRoute>
                } />
                <Route path="/admin/cases/*" element={
                  <RoleRoute roles={['ADMIN']}>
                    <CommitteeCaseReview />
                  </RoleRoute>
                } />
                <Route path="/admin/settings" element={
                  <RoleRoute roles={['ADMIN']}>
                    <AdminSettings />
                  </RoleRoute>
                } />
                <Route path="/admin/parent-meetings" element={
                  <RoleRoute roles={['ADMIN']}>
                    <ParentMeetings />
                  </RoleRoute>
                } />

                {/* Reports — institutional oversight views. Every figure is
                    derived from records the role can already read. */}
                <Route path="/reports" element={
                  <RoleRoute roles={['HOD', 'COMMITTEE', 'PRINCIPAL', 'ADMIN']}>
                    <Reports />
                  </RoleRoute>
                } />
                <Route path="/reports/:reportId" element={
                  <RoleRoute roles={['HOD', 'COMMITTEE', 'PRINCIPAL', 'ADMIN']}>
                    <Reports />
                  </RoleRoute>
                } />

                {/* HOD Routes */}
                <Route path="/hod" element={
                  <RoleRoute roles={['HOD']}>
                    <HODDashboard />
                  </RoleRoute>
                } />
                <Route path="/hod/dashboard" element={
                  <RoleRoute roles={['HOD']}>
                    <HODDashboard />
                  </RoleRoute>
                } />
                <Route path="/hod/cases" element={
                  <RoleRoute roles={['HOD']}>
                    <CommitteeQueue />
                  </RoleRoute>
                } />
                <Route path="/hod/review/*" element={
                  <RoleRoute roles={['HOD', 'ADMIN']}>
                    <HODReview />
                  </RoleRoute>
                } />
                <Route path="/hod/parent-meetings" element={
                  <RoleRoute roles={['HOD']}>
                    <ParentMeetings />
                  </RoleRoute>
                } />

                {/* Principal Routes */}
                <Route path="/principal" element={
                  <RoleRoute roles={['PRINCIPAL']}>
                    <PrincipalDashboard />
                  </RoleRoute>
                } />
                <Route path="/principal/dashboard" element={
                  <RoleRoute roles={['PRINCIPAL']}>
                    <PrincipalDashboard />
                  </RoleRoute>
                } />

                {/* Counsellor Routes */}
                <Route path="/counsellor" element={
                  <RoleRoute roles={['COUNSELLOR']}>
                    <CounsellorDashboard />
                  </RoleRoute>
                } />
                <Route path="/counsellor/dashboard" element={
                  <RoleRoute roles={['COUNSELLOR']}>
                    <CounsellorDashboard />
                  </RoleRoute>
                } />
                <Route path="/counsellor/records" element={
                  <RoleRoute roles={['COUNSELLOR']}>
                    <CounsellorRecords />
                  </RoleRoute>
                } />
                {/* Unknown paths render the standalone 404 — declared at the
                    top level below, OUTSIDE the auth-gated AppLayout, so
                    logged-out visitors see it too */}
              </Route>
            </Routes>
          </NotificationProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
