import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.119.2';

export type AttemptResult = 'paid' | 'pending' | 'failed' | 'needs_refund' | 'unknown';

interface PaystackTransaction {
  status: string;
  amount: number;
  currency: string;
}

export function requiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing server environment variable: ${name}`);
  return value;
}

export function serviceClient(): SupabaseClient {
  return createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function paystack<T>(path: string, body?: unknown): Promise<T> {
  const base = Deno.env.get('PAYSTACK_API_URL') ?? 'https://api.paystack.co';
  const response = await fetch(`${base}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${requiredEnv('PAYSTACK_SECRET_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.status) {
    throw new Error(`Paystack ${path.split('/')[2]} failed: HTTP ${response.status} ${result?.message ?? ''}`);
  }
  return result.data as T;
}

/** Ask Paystack what happened to an attempt, and record the outcome if it is final. */
export async function settleAttempt(client: SupabaseClient, reference: string): Promise<AttemptResult> {
  const transaction = await paystack<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
  // "abandoned" means not completed yet: the customer can still go back and pay.
  if (!['success', 'failed', 'reversed'].includes(transaction.status)) {
    return transaction.status === 'abandoned' ? 'unknown' : 'pending';
  }
  const { data, error } = await client.rpc('settle_online_payment', {
    p_reference: reference,
    p_succeeded: transaction.status === 'success',
    p_amount_minor: transaction.amount,
    p_currency: transaction.currency,
  });
  if (error) throw new Error(`Could not record payment ${reference}: ${error.message}`);
  return data as AttemptResult;
}

const APP_SCHEMES = ['abacusai1795922454:', 'exp:', 'exps:'];

/** Only send people back to this app, or to a website listed in APP_WEB_ORIGINS. */
export function isAllowedReturnUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (APP_SCHEMES.includes(url.protocol)) return true;
  const origins = (Deno.env.get('APP_WEB_ORIGINS') ?? '').split(',').map(origin => origin.trim());
  return ['http:', 'https:'].includes(url.protocol) && origins.includes(url.origin);
}
