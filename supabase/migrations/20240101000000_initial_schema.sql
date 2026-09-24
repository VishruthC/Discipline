-- ==========================================
-- PHASE 1: DATABASE SCHEMA
-- College Discipline Monitoring System (CDMS)
-- Target: PostgreSQL (Supabase)
-- ==========================================

-- 1. ENUMS
CREATE TYPE user_role AS ENUM ('STUDENT', 'FACULTY', 'COMMITTEE', 'ADMIN');
CREATE TYPE severity_level AS ENUM ('MINOR', 'MODERATE', 'MAJOR', 'CRITICAL');
CREATE TYPE case_status AS ENUM (
    'REPORTED', 
    'AWAITING_STUDENT_RESPONSE', 
    'STUDENT_RESPONSE_SUBMITTED', 
    'COMMITTEE_REVIEW', 
    'ACTION_ASSIGNED', 
    'RESOLVED', 
    'REJECTED', 
    'WITHDRAWN'
);
CREATE TYPE evidence_context AS ENUM ('REPORT', 'RESPONSE', 'COMMITTEE');

-- 2. TAXONOMY TABLES
CREATE TABLE departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE violation_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true
);

CREATE TABLE action_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true
);

-- 3. CORE ENTITIES
-- Users table maps to Supabase auth.users via the id field
CREATE TABLE users (
    id UUID PRIMARY KEY,
    role user_role NOT NULL,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    identifier TEXT, -- Student ID, Employee ID, etc.
    department_id UUID REFERENCES departments(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- Central cases table
CREATE TABLE cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES users(id),
    reported_by UUID NOT NULL REFERENCES users(id),
    category_id UUID NOT NULL REFERENCES violation_categories(id),
    severity severity_level NOT NULL,
    status case_status NOT NULL DEFAULT 'REPORTED',
    incident_date DATE NOT NULL,
    location TEXT,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

-- Trigger to automatically update updated_at on cases
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_cases_updated_at
    BEFORE UPDATE ON cases
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Student Responses
CREATE TABLE student_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID UNIQUE NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    explanation TEXT NOT NULL,
    submitted_at TIMESTAMPTZ DEFAULT NOW()
);

-- Case Evidence
CREATE TABLE case_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    uploaded_by UUID NOT NULL REFERENCES users(id),
    file_url TEXT NOT NULL,
    file_type TEXT NOT NULL,
    context evidence_context NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Committee Reviews (Internal Notes)
CREATE TABLE committee_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES users(id),
    internal_notes TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Disciplinary Actions
CREATE TABLE disciplinary_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    action_type_id UUID NOT NULL REFERENCES action_types(id),
    assigned_by UUID NOT NULL REFERENCES users(id),
    deadline DATE,
    completed_at TIMESTAMPTZ,
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Audit Logs
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES users(id),
    action TEXT NOT NULL,
    case_id UUID REFERENCES cases(id),
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. INDEXES for Performance
CREATE INDEX idx_cases_student_id ON cases(student_id);
CREATE INDEX idx_cases_reported_by ON cases(reported_by);
CREATE INDEX idx_cases_status ON cases(status);
CREATE INDEX idx_cases_category ON cases(category_id);
CREATE INDEX idx_audit_logs_case_id ON audit_logs(case_id);
