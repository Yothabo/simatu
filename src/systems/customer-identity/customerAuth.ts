import { createClient } from '@supabase/supabase-js';
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!supabaseUrl || !supabaseKey) throw new Error('Missing Supabase environment variables for customer authentication.');
// Isolated from the administrator session to prevent customer OTP sign-in replacing admin access.
export const customerSupabase = createClient(supabaseUrl, supabaseKey, {
  auth: { storageKey: 'simatu-customer-auth', persistSession: true, autoRefreshToken: true },
});
