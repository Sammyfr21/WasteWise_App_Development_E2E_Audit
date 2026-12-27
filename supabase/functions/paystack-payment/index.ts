import {
  isAllowedReturnUrl, paystack, requiredEnv, serviceClient, settleAttempt,
} from '../_shared/paystack.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const REUSE_ATTEMPT_MS = 30 * 60 * 1000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: corsHeaders });

// POST { action: 'status' | 'start', payment_id, return_to? }
//   status -> { enabled, status: 'paid' | 'pending' | 'unpaid' }
//   start  -> the same, plus the Paystack checkout url when there is something to pay
Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405);

  const input = await request.json().catch(() => null) as
    { action?: unknown; payment_id?: unknown; return_to?: unknown } | null;
  const paymentId = typeof input?.payment_id === 'string' && UUID.test(input.payment_id) ? input.payment_id : null;
  if (!paymentId || (input?.action !== 'status' && input?.action !== 'start')) {
    return reply({ error: 'Invalid request.' }, 400);
  }

  try {
    const client = serviceClient();
    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    const { data: auth } = await client.auth.getUser(token);
    if (!auth.user) return reply({ error: 'Please sign in again.' }, 401);

    const { data: payment, error } = await client.from('payments')
      .select('id, user_id, request_id, amount, currency, payment_status, owner:profiles!user_id(email, is_active)')
      .eq('id', paymentId).eq('user_id', auth.user.id).maybeSingle();
    if (error) throw new Error(error.message);
    const owner = payment?.owner as unknown as { email: string; is_active: boolean } | undefined;
    if (!payment || !owner?.is_active) return reply({ error: 'Payment not found.' }, 404);

    const enabled = Boolean(Deno.env.get('PAYSTACK_SECRET_KEY'));
    if (payment.payment_status === 'paid') return reply({ enabled, status: 'paid' });
    if (!enabled) {
      if (input.action === 'status') return reply({ enabled, status: 'unpaid' });
      return reply({ error: 'Mobile Money is not available yet. Please pay your collector.' }, 503);
    }
    if (payment.payment_status === 'refunded') return reply({ enabled: false, status: 'unpaid' });

    // Check the last attempt before opening another, so nobody pays twice.
    const { data: attempt, error: attemptError } = await client.from('payment_attempts')
      .select('reference, authorization_url, created_at')
      .eq('payment_id', payment.id).eq('status', 'started')
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (attemptError) throw new Error(attemptError.message);
    if (attempt) {
      const result = await settleAttempt(client, attempt.reference);
      if (result === 'paid' || result === 'pending') return reply({ enabled, status: result });
      if (input.action === 'start' && result === 'unknown'
        && Date.now() - new Date(attempt.created_at).getTime() < REUSE_ATTEMPT_MS) {
        return reply({ enabled, status: 'unpaid', url: attempt.authorization_url });
      }
    }
    if (input.action === 'status') return reply({ enabled, status: 'unpaid' });

    const returnTo = typeof input.return_to === 'string' ? input.return_to : '';
    if (!isAllowedReturnUrl(returnTo)) return reply({ error: 'Invalid return address.' }, 400);

    const reference = `WWP-${crypto.randomUUID()}`;
    const amountMinor = Math.round(Number(payment.amount) * 100);
    // Paystack returns people to a web address, which forwards them to the app.
    const callback = new URL('/functions/v1/paystack-webhook', Deno.env.get('PUBLIC_API_URL') ?? requiredEnv('SUPABASE_URL'));
    callback.searchParams.set('return_to', returnTo);
    const checkout = await paystack<{ authorization_url: string }>('/transaction/initialize', {
      email: owner.email || auth.user.email,
      amount: amountMinor,
      currency: payment.currency,
      reference,
      channels: ['mobile_money'],
      callback_url: callback.toString(),
      metadata: { payment_id: payment.id, request_id: payment.request_id },
    });
    const { error: insertError } = await client.from('payment_attempts').insert({
      reference,
      payment_id: payment.id,
      request_id: payment.request_id,
      amount_minor: amountMinor,
      currency: payment.currency,
      authorization_url: checkout.authorization_url,
    });
    if (insertError) throw new Error(insertError.message);
    return reply({ enabled, status: 'unpaid', url: checkout.authorization_url });
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Payment request failed.');
    return reply({ error: 'Mobile Money is temporarily unavailable. Please try again.' }, 503);
  }
});
