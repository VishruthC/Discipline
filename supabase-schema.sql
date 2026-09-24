-- Create enum types
CREATE TYPE user_role AS ENUM ('STUDENT', 'FACULTY', 'COMMITTEE', 'ADMIN');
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
CREATE TYPE severity_level AS ENUM ('MINOR', 'MODERATE', 'MAJOR', 'CRITICAL');
CREATE TYPE evidence_context AS ENUM ('REPORT', 'RESPONSE', 'COMMITTEE');

-- Create tables
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  role user_role NOT NULL,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  identifier TEXT,
  department_id TEXT
);

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT
);

CREATE TABLE action_types (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL
);

CREATE TABLE cases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES users(id) NOT NULL,
  reported_by UUID REFERENCES users(id) NOT NULL,
  category_id UUID REFERENCES categories(id) NOT NULL,
  severity severity_level NOT NULL,
  status case_status NOT NULL DEFAULT 'REPORTED',
  incident_date DATE NOT NULL,
  location TEXT,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE evidence (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  case_id UUID REFERENCES cases(id) ON DELETE CASCADE NOT NULL,
  uploaded_by UUID REFERENCES users(id) NOT NULL,
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  context evidence_context NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE student_responses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  case_id UUID REFERENCES cases(id) ON DELETE CASCADE UNIQUE NOT NULL,
  explanation TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE disciplinary_actions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  case_id UUID REFERENCES cases(id) ON DELETE CASCADE UNIQUE NOT NULL,
  action_type_id UUID REFERENCES action_types(id) NOT NULL,
  assigned_by UUID REFERENCES users(id) NOT NULL,
  deadline TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed basic data
INSERT INTO categories (name) VALUES 
  ('Academic Integrity'),
  ('Code of Conduct'),
  ('Property Damage'),
  ('Substance Policy');

INSERT INTO action_types (name) VALUES 
  ('Formal Warning'),
  ('Probation'),
  ('Suspension'),
  ('Expulsion');

-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE action_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE disciplinary_actions ENABLE ROW LEVEL SECURITY;

-- Create generous RLS policies for testing
CREATE POLICY "Enable read access for all users" ON users FOR SELECT USING (true);
CREATE POLICY "Enable all access for all users" ON cases FOR ALL USING (true);
CREATE POLICY "Enable all access for all users" ON evidence FOR ALL USING (true);
CREATE POLICY "Enable all access for all users" ON student_responses FOR ALL USING (true);
CREATE POLICY "Enable all access for all users" ON disciplinary_actions FOR ALL USING (true);
CREATE POLICY "Enable read access for all users" ON categories FOR SELECT USING (true);
CREATE POLICY "Enable read access for all users" ON action_types FOR SELECT USING (true);
