import { createHmac, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { isAllowedReturnUrl, serviceClient, settleAttempt } from '../_shared/paystack.ts';

const TOLERANCE_SECONDS = 300;

function matches(secret: string, content: Uint8Array[], signature: string): boolean {
  if (!/^[0-9a-f]{128}$/.test(signature)) return false;
  const hmac = createHmac('sha512', secret);
  for (const part of content) hmac.update(part);
  return timingSafeEqual(hmac.digest(), Buffer.from(signature, 'hex'));
}

// Paystack sends "Paystack-Signature" once a webhook signing secret exists, and
// "x-paystack-signature" while the account still has a secret key.
// https://paystack.com/docs/payments/webhooks/
function isFromPaystack(headers: Headers, body: Uint8Array): boolean {
  const signingSecret = Deno.env.get('PAYSTACK_WEBHOOK_SECRET');
  const header = headers.get('paystack-signature');
  if (signingSecret && header) {
    const fields = header.split(',').map(field => field.trim());
    const time = fields.find(field => field.startsWith('t='))?.slice(2) ?? '';
    if (!/^\d+$/.test(time) || Math.abs(Date.now() / 1000 - Number(time)) > TOLERANCE_SECONDS) return false;
    const prefix = new TextEncoder().encode(`${time}.`);
    return fields
      .filter(field => field.startsWith('v1='))
      .some(field => matches(signingSecret, [prefix, body], field.slice(field.indexOf(':') + 1)));
  }
  const secretKey = Deno.env.get('PAYSTACK_SECRET_KEY');
  return Boolean(secretKey) && matches(secretKey!, [body], headers.get('x-paystack-signature') ?? '');
}

Deno.serve(async request => {
  if (request.method === 'GET') {
    const returnTo = new URL(request.url).searchParams.get('return_to') ?? '';
    return isAllowedReturnUrl(returnTo)
      ? new Response(null, { status: 302, headers: { Location: returnTo } })
      : new Response('You can close this page and go back to WasteWise.', { status: 200 });
  }
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const body = new Uint8Array(await request.arrayBuffer());
  if (!isFromPaystack(request.headers, body)) return new Response('Invalid signature', { status: 401 });

  try {
    const event = JSON.parse(new TextDecoder().decode(body));
    const reference = event?.data?.reference;
    if (event?.event === 'charge.success' && typeof reference === 'string' && reference.startsWith('WWP-')) {
      await settleAttempt(serviceClient(), reference);
    }
    return new Response('ok');
  } catch (error) {
    // A failure response makes Paystack send the event again later.
    console.error(error instanceof Error ? error.message : 'Webhook failed.');
    return new Response('Try again', { status: 500 });
  }
});
