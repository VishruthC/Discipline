-- ==========================================
-- PHASE 3: ROW LEVEL SECURITY (RLS) POLICIES
-- College Discipline Monitoring System (CDMS)
-- ==========================================

-- 1. ENABLE RLS ON ALL TABLES
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE violation_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE action_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE case_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE committee_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE disciplinary_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- 2. HELPER FUNCTION: Get Auth Role
-- This securely retrieves the role of the authenticated user to simplify policies
-- and prevent infinite recursion when querying the users table.
CREATE OR REPLACE FUNCTION public.get_auth_role()
RETURNS user_role AS $$
DECLARE
  v_role user_role;
BEGIN
  SELECT role INTO v_role FROM public.users WHERE id = auth.uid();
  RETURN v_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. TAXONOMY POLICIES (Read-Only for all authenticated users)
CREATE POLICY "Allow authenticated read on departments" ON departments FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated read on categories" ON violation_categories FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated read on action_types" ON action_types FOR SELECT USING (auth.role() = 'authenticated');

-- Admin can manage taxonomies
CREATE POLICY "Admins manage departments" ON departments FOR ALL USING (get_auth_role() = 'ADMIN');
CREATE POLICY "Admins manage categories" ON violation_categories FOR ALL USING (get_auth_role() = 'ADMIN');
CREATE POLICY "Admins manage action types" ON action_types FOR ALL USING (get_auth_role() = 'ADMIN');

-- 4. USERS POLICIES
CREATE POLICY "Users can view their own profile" ON users FOR SELECT USING (id = auth.uid());
CREATE POLICY "Faculty can view students" ON users FOR SELECT USING (get_auth_role() = 'FACULTY' AND role = 'STUDENT');
CREATE POLICY "Committee and Admin can view all users" ON users FOR SELECT USING (get_auth_role() IN ('COMMITTEE', 'ADMIN'));
CREATE POLICY "Admin can manage all users" ON users FOR ALL USING (get_auth_role() = 'ADMIN');

-- 5. CASES POLICIES
CREATE POLICY "Students view own cases" ON cases FOR SELECT USING (student_id = auth.uid());
CREATE POLICY "Faculty view own reported cases" ON cases FOR SELECT USING (reported_by = auth.uid());
CREATE POLICY "Committee and Admin view all cases" ON cases FOR SELECT USING (get_auth_role() IN ('COMMITTEE', 'ADMIN'));

CREATE POLICY "Faculty can insert cases" ON cases FOR INSERT WITH CHECK (get_auth_role() IN ('FACULTY', 'ADMIN') AND reported_by = auth.uid());
CREATE POLICY "Committee and Admin can update cases" ON cases FOR UPDATE USING (get_auth_role() IN ('COMMITTEE', 'ADMIN'));

-- 6. STUDENT RESPONSES POLICIES
CREATE POLICY "Students can view and create own responses" ON student_responses 
    FOR ALL USING (
        EXISTS (SELECT 1 FROM cases WHERE cases.id = student_responses.case_id AND cases.student_id = auth.uid())
    );

CREATE POLICY "Faculty can view responses for their reported cases" ON student_responses FOR SELECT
    USING (
        EXISTS (SELECT 1 FROM cases WHERE cases.id = student_responses.case_id AND cases.reported_by = auth.uid())
    );

CREATE POLICY "Committee and Admin can view all responses" ON student_responses FOR SELECT USING (get_auth_role() IN ('COMMITTEE', 'ADMIN'));

-- 7. EVIDENCE POLICIES
CREATE POLICY "Users view evidence linked to accessible cases" ON case_evidence FOR SELECT 
    USING (
        get_auth_role() IN ('COMMITTEE', 'ADMIN') OR 
        EXISTS (
            SELECT 1 FROM cases 
            WHERE cases.id = case_evidence.case_id 
            AND (cases.student_id = auth.uid() OR cases.reported_by = auth.uid())
        )
    );

CREATE POLICY "Users can upload evidence" ON case_evidence FOR INSERT WITH CHECK (uploaded_by = auth.uid());

-- 8. COMMITTEE REVIEWS (STRICT ISOLATION)
-- Students and Faculty must NEVER see internal committee notes
CREATE POLICY "Only Committee and Admin view/manage internal notes" ON committee_reviews 
    FOR ALL USING (get_auth_role() IN ('COMMITTEE', 'ADMIN'));

-- 9. DISCIPLINARY ACTIONS
CREATE POLICY "Students view own actions" ON disciplinary_actions FOR SELECT 
    USING (
        EXISTS (SELECT 1 FROM cases WHERE cases.id = disciplinary_actions.case_id AND cases.student_id = auth.uid())
    );
CREATE POLICY "Committee and Admin manage actions" ON disciplinary_actions FOR ALL USING (get_auth_role() IN ('COMMITTEE', 'ADMIN'));

-- 10. AUDIT LOGS
CREATE POLICY "Admins manage audit logs" ON audit_logs FOR ALL USING (get_auth_role() = 'ADMIN');
CREATE POLICY "System can insert audit logs" ON audit_logs FOR INSERT WITH CHECK (true); -- Usually restricted via API layer or trigger 
