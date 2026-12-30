import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// The app can render a demo preview without credentials. Real auth, storage and
// realtime become available after adding the two Supabase environment variables.
export const supabase = url && key ? createClient(url, key) : null;
export const hasSupabase = Boolean(supabase);