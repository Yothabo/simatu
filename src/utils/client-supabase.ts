import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Keep client identity separate from the platform Super Admin Supabase session.
// Leave the client unavailable in isolated UI tests that intentionally omit env configuration.
export const clientSupabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        storageKey: 'simatu-client-auth-token',
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;
