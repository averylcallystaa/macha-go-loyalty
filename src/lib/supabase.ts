import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('YOUR_PROJECT_REF')
);

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

export const AUTHORIZED_ADMIN_EMAIL = 'averylcallystaa@gmail.com';

export function normalizeIndonesianWhatsApp(raw: string): string | null {
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.startsWith('08') && digits.length >= 10 && digits.length <= 14) {
    return '+62' + digits.slice(1);
  }
  if (digits.startsWith('628') && digits.length >= 11 && digits.length <= 15) {
    return '+' + digits;
  }
  if (digits.startsWith('8') && digits.length >= 9 && digits.length <= 13) {
    return '+62' + digits;
  }
  return null;
}
