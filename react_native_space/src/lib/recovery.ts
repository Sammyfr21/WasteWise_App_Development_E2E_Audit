import { supabase } from './supabase';

const INVALID_LINK = 'This reset link is invalid or has expired. Please request a new one.';

/** Sign in with the tokens in a password-reset link. Returns an error message, or null on success. */
export async function openRecoverySession(url: string | null): Promise<string | null> {
  if (!url) return INVALID_LINK;
  // Supabase puts the tokens after "#", and may put errors after "?" or "#".
  const [beforeHash = '', hash = ''] = url.split('#');
  const params = new URLSearchParams([beforeHash.split('?')[1], hash].filter(Boolean).join('&'));
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (params.get('type') !== 'recovery' || !accessToken || !refreshToken) return INVALID_LINK;

  try {
    const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    return error ? INVALID_LINK : null;
  } catch {
    return 'Could not open the reset link. Check your connection and try again.';
  }
}
