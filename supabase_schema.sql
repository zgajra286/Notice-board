-- SAAVI Notice Board & School ERP - Supabase Database Schema with RBAC & RLS
-- Run this script in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)

-- 1. Profiles Table (Linked 1-to-1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT,
    email TEXT UNIQUE,
    role TEXT NOT NULL CHECK (role IN ('teacher', 'guardian')),
    must_change_password BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure email and must_change_password columns exist if upgrading table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT false;

-- 2. Rosters / Students Table
CREATE TABLE IF NOT EXISTS public.rosters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_code TEXT NOT NULL UNIQUE,
    student_name TEXT NOT NULL,
    roll_no TEXT,
    class_name TEXT NOT NULL,
    section TEXT NOT NULL,
    guardian_name TEXT,
    relation TEXT,
    guardian_email TEXT,
    guardian_phone TEXT,
    preferred_language TEXT DEFAULT 'hi',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rosters_class_section ON public.rosters (class_name, section);
CREATE INDEX IF NOT EXISTS idx_rosters_guardian_email ON public.rosters (guardian_email);

-- 3. Guardian to Students Junction Table (Supports multi-student guardians)
CREATE TABLE IF NOT EXISTS public.guardian_students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    guardian_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    student_code TEXT NOT NULL REFERENCES public.rosters(student_code) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (guardian_id, student_code)
);

CREATE INDEX IF NOT EXISTS idx_guardian_students_guardian ON public.guardian_students (guardian_id);

-- 4. Notices Table
CREATE TABLE IF NOT EXISTS public.notices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    description_hi TEXT,
    class_name TEXT NOT NULL,
    section TEXT NOT NULL,
    location TEXT,
    event_start TIMESTAMPTZ,
    event_end TIMESTAMPTZ,
    voice_note_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notices_created_at ON public.notices (created_at DESC);

-- 5. Storage Bucket for Voice Notes
INSERT INTO storage.buckets (id, name, public)
VALUES ('voice-notes', 'voice-notes', true)
ON CONFLICT (id) DO NOTHING;

-- 6. Helper Database Functions for RLS Checks
CREATE OR REPLACE FUNCTION public.is_teacher()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'teacher'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_guardian()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'guardian'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. Automatic Profile Creation Trigger on New Auth User
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, must_change_password)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'guardian'),
    COALESCE((NEW.raw_user_meta_data->>'must_change_password')::boolean, false)
  )
  ON CONFLICT (id) DO UPDATE SET 
    email = EXCLUDED.email,
    must_change_password = COALESCE(EXCLUDED.must_change_password, profiles.must_change_password);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 8. Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rosters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardian_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;

-- Drop legacy permissive policies if present
DROP POLICY IF EXISTS "Allow public read access to rosters" ON public.rosters;
DROP POLICY IF EXISTS "Allow public insert to rosters" ON public.rosters;
DROP POLICY IF EXISTS "Allow public update to rosters" ON public.rosters;
DROP POLICY IF EXISTS "Allow public delete to rosters" ON public.rosters;
DROP POLICY IF EXISTS "Allow public read access to notices" ON public.notices;
DROP POLICY IF EXISTS "Allow public insert to notices" ON public.notices;
DROP POLICY IF EXISTS "Allow public delete to notices" ON public.notices;

-- Drop policies to allow clean re-execution of schema script
DROP POLICY IF EXISTS "Profiles self & teacher select" ON public.profiles;
DROP POLICY IF EXISTS "Profiles self update non-role" ON public.profiles;

DROP POLICY IF EXISTS "Notices read authenticated" ON public.notices;
DROP POLICY IF EXISTS "Notices insert teachers" ON public.notices;
DROP POLICY IF EXISTS "Notices update teachers" ON public.notices;
DROP POLICY IF EXISTS "Notices delete teachers" ON public.notices;

DROP POLICY IF EXISTS "Rosters teachers select" ON public.rosters;
DROP POLICY IF EXISTS "Rosters guardians select" ON public.rosters;
DROP POLICY IF EXISTS "Rosters teachers insert" ON public.rosters;
DROP POLICY IF EXISTS "Rosters teachers update" ON public.rosters;
DROP POLICY IF EXISTS "Rosters teachers delete" ON public.rosters;

DROP POLICY IF EXISTS "Guardian students guardian select" ON public.guardian_students;
DROP POLICY IF EXISTS "Guardian students teachers full access" ON public.guardian_students;

-- PROFILES POLICIES
CREATE POLICY "Profiles self & teacher select"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_teacher());

CREATE POLICY "Profiles self update non-role"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));

-- NOTICES POLICIES (Teachers: Full Access | Guardians: Read-only)
CREATE POLICY "Notices read authenticated"
  ON public.notices FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Notices insert teachers"
  ON public.notices FOR INSERT
  TO authenticated
  WITH CHECK (public.is_teacher());

CREATE POLICY "Notices update teachers"
  ON public.notices FOR UPDATE
  TO authenticated
  USING (public.is_teacher())
  WITH CHECK (public.is_teacher());

CREATE POLICY "Notices delete teachers"
  ON public.notices FOR DELETE
  TO authenticated
  USING (public.is_teacher());

-- ROSTERS POLICIES (Teachers: Full Access | Guardians: Access own linked students only)
CREATE POLICY "Rosters guardians select"
  ON public.rosters FOR SELECT
  TO authenticated
  USING (
    public.is_teacher() OR 
    student_code IN (
      SELECT student_code FROM public.guardian_students WHERE guardian_id = auth.uid()
    )
  );

CREATE POLICY "Rosters teachers insert"
  ON public.rosters FOR INSERT
  TO authenticated
  WITH CHECK (public.is_teacher());

CREATE POLICY "Rosters teachers update"
  ON public.rosters FOR UPDATE
  TO authenticated
  USING (public.is_teacher())
  WITH CHECK (public.is_teacher());

CREATE POLICY "Rosters teachers delete"
  ON public.rosters FOR DELETE
  TO authenticated
  USING (public.is_teacher());

-- GUARDIAN_STUDENTS POLICIES
CREATE POLICY "Guardian students guardian select"
  ON public.guardian_students FOR SELECT
  TO authenticated
  USING (guardian_id = auth.uid() OR public.is_teacher());

CREATE POLICY "Guardian students teachers full access"
  ON public.guardian_students FOR ALL
  TO authenticated
  USING (public.is_teacher())
  WITH CHECK (public.is_teacher());

-- STORAGE BUCKET POLICIES (voice-notes)
DROP POLICY IF EXISTS "Allow public uploads to voice-notes" ON storage.objects;
DROP POLICY IF EXISTS "Allow public reads from voice-notes" ON storage.objects;
DROP POLICY IF EXISTS "Voice notes read authenticated" ON storage.objects;
DROP POLICY IF EXISTS "Voice notes insert teachers" ON storage.objects;

CREATE POLICY "Voice notes read authenticated"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'voice-notes');

CREATE POLICY "Voice notes insert teachers"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'voice-notes' AND public.is_teacher());

-- 9. Provisioning Seed Instructions for Development / Testing
/*
  To manually create initial test users in Supabase Dashboard -> Authentication -> Users:

  Teacher Account:
    Email: teacher@saavi.edu
    Password: Password123!
    User Metadata: { "full_name": "Sharma Teacher", "role": "teacher" }

  Guardian Account:
    Email: guardian@saavi.edu
    Password: Password123!
    User Metadata: { "full_name": "Sunita Sharma", "role": "guardian" }
*/
