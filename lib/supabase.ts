import { createClient } from '@supabase/supabase-js';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321';
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'missing';
export const supabase = createClient(url, anon);
export const asUser = (auth: string) => createClient(url, anon, { global: { headers: { Authorization: auth } } });
export const admin = () => createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!);
