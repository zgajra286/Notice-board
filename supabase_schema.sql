# SAAVI Notice Board - Supabase Database & Storage Setup Schema
-- Run this script in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)

-- 1. Create Rosters Table with Exact Columns & Unique Constraint to Prevent Duplicates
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

-- Index for fast roster queries by student code, class, and section
CREATE INDEX IF NOT EXISTS idx_rosters_class_section ON public.rosters (class_name, section);

-- 2. Create Notices Table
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

-- Index for ordering notices
CREATE INDEX IF NOT EXISTS idx_notices_created_at ON public.notices (created_at DESC);

-- 3. Storage Bucket for Voice Notes
INSERT INTO storage.buckets (id, name, public)
VALUES ('voice-notes', 'voice-notes', true)
ON CONFLICT (id) DO NOTHING;

-- 4. Enable Row Level Security (RLS) & Allow Read/Write for Anonymous/Public Users
ALTER TABLE public.rosters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access to rosters" ON public.rosters FOR SELECT USING (true);
CREATE POLICY "Allow public insert to rosters" ON public.rosters FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update to rosters" ON public.rosters FOR UPDATE USING (true);
CREATE POLICY "Allow public delete to rosters" ON public.rosters FOR DELETE USING (true);

CREATE POLICY "Allow public read access to notices" ON public.notices FOR SELECT USING (true);
CREATE POLICY "Allow public insert to notices" ON public.notices FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public delete to notices" ON public.notices FOR DELETE USING (true);

-- Storage Policy for Voice Notes Bucket
CREATE POLICY "Allow public uploads to voice-notes" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'voice-notes');
CREATE POLICY "Allow public reads from voice-notes" ON storage.objects FOR SELECT USING (bucket_id = 'voice-notes');
