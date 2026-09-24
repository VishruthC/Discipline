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
                  <RoleRoute roles={['FACULTY', 'ADMIN']}>
                    <ReportViolation />
                  </RoleRoute>
                } />
                <Route path="/faculty/reports" element={
                  <RoleRoute roles={['FACULTY']}>
                    <FacultyReports />
                  </RoleRoute>
                } />
                <Route path="/faculty/reports/*" element={
                  <RoleRoute roles={['FACULTY', 'ADMIN']}>
                    <FacultyReportDetails />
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
                <Route path="/admin/settings" element={
                  <RoleRoute roles={['ADMIN']}>
                    <AdminSettings />
                  </RoleRoute>
                } />
                
                {/* Catch-all redirect */}
                <Route path="*" element={<Navigate to="/login" replace />} />
              </Route>
            </Routes>
          </NotificationProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
