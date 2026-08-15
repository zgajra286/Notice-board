-- Migration: Add must_change_password to profiles and update RLS policies for SAAVI Auth & Roster Upload Spec

-- 1. Add must_change_password column to public.profiles if not exists
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT false;

-- 2. Add email unique index / constraint if not existing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'profiles_email_key'
    ) THEN
        ALTER TABLE public.profiles ADD CONSTRAINT profiles_email_key UNIQUE (email);
    END IF;
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;

-- 3. Update Rosters Select RLS Policy to allow Guardians to read their own linked students
DROP POLICY IF EXISTS "Rosters teachers select" ON public.rosters;
DROP POLICY IF EXISTS "Rosters guardians select" ON public.rosters;

CREATE POLICY "Rosters guardians select"
  ON public.rosters FOR SELECT
  TO authenticated
  USING (
    public.is_teacher() OR 
    student_code IN (
      SELECT student_code FROM public.guardian_students WHERE guardian_id = auth.uid()
    )
  );

-- 4. Update Profile Handle New User Trigger to include must_change_password from user metadata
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
