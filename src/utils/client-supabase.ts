import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing Supabase environment variables. Check your .env file.');
}

// Keep client identity separate from the platform Super Admin Supabase session.
export const clientSupabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storageKey: 'simatu-client-auth-token',
    persistSession: true,
    autoRefreshToken: true,
  },
});
