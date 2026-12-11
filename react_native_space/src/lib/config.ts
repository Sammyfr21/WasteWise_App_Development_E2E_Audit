// Public Supabase client configuration.
declare const process: { env: { EXPO_PUBLIC_SUPABASE_URL?: string; EXPO_PUBLIC_SUPABASE_ANON_KEY?: string } };
// Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.
// These are public client credentials; never put a service-role key in the app.
const configuredUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const configuredAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

export const SUPABASE_URL = configuredUrl || 'https://placeholder.supabase.co';
export const SUPABASE_ANON_KEY = configuredAnonKey || 'missing-supabase-anon-key';

export const isSupabaseConfigured = Boolean(
  configuredUrl &&
  configuredAnonKey &&
  !configuredUrl.includes('YOUR-PROJECT') &&
  !configuredAnonKey.includes('YOUR-ANON-PUBLIC-KEY'),
);
