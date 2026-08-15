import { createClient } from '@supabase/supabase-js';

// Fallback to active Supabase project credentials if VITE_ env vars are unconfigured in Vercel settings
const defaultUrl = 'https://yxidivqntobopoarmmuu.supabase.co';
const defaultAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl4aWRpdnFudG9ib3BvYXJtbXV1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NDAzMjgsImV4cCI6MjEwMjExNjMyOH0.buJQo8qCe_jYrtFqZfqI9_LZxKzpFmHzNnmEX-MTjFM';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || defaultUrl;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || defaultAnonKey;

export const isSupabaseConfigured = true;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Expose on window object for DevTools console debugging
if (typeof window !== 'undefined') {
  window.supabase = supabase;
}
