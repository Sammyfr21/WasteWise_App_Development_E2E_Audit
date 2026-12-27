import { createClient } from 'npm:@supabase/supabase-js@2.119.2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_ACCOUNTS_PER_PHONE = 5;

const invalidCredentials = () =>
  Response.json({ error: 'Invalid phone number or password.' }, {
    status: 401,
    headers: corsHeaders,
  });

function getRequiredEnvironment(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing server environment variable: ${name}`);
  return value;
}

// Keep in step with public.normalize_phone() in supabase_launch_fixes.sql.
function normalizePhone(value: string): string {
  const phone = value.replace(/[\s()-]/g, '');
  if (/^0\d{9}$/.test(phone)) return `+233${phone.slice(1)}`;
  if (/^233\d{9}$/.test(phone)) return `+${phone}`;
  return phone;
}

async function hmac(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed.' }, {
      status: 405,
      headers: corsHeaders,
    });
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > 8192) {
    return Response.json({ error: 'Invalid request.' }, {
      status: 413,
      headers: corsHeaders,
    });
  }

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, {
      status: 400,
      headers: corsHeaders,
    });
  }
  if (!parsedBody || typeof parsedBody !== 'object' || Array.isArray(parsedBody)) {
    return Response.json({ error: 'Invalid request.' }, {
      status: 400,
      headers: corsHeaders,
    });
  }

  const input = parsedBody as { phone?: unknown; password?: unknown };
  const phone = typeof input.phone === 'string' ? normalizePhone(input.phone) : '';
  const password = typeof input.password === 'string' ? input.password : '';
  if (!phone || phone.length > 32 || !password || password.length > 256) {
    return invalidCredentials();
  }

  try {
    const url = getRequiredEnvironment('SUPABASE_URL');
    const anonKey = getRequiredEnvironment('SUPABASE_ANON_KEY');
    const serviceRoleKey = getRequiredEnvironment('SUPABASE_SERVICE_ROLE_KEY');
    const rateLimitSecret = getRequiredEnvironment('PHONE_LOGIN_RATE_LIMIT_SECRET');
    if (new TextEncoder().encode(rateLimitSecret).length < 32) {
      throw new Error('PHONE_LOGIN_RATE_LIMIT_SECRET must contain at least 32 bytes.');
    }

    const clientOptions = {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    };
    const adminClient = createClient(url, serviceRoleKey, clientOptions);
    const authClient = createClient(url, anonKey, clientOptions);
    const forwardedFor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const ipAddress = request.headers.get('cf-connecting-ip')?.trim() || forwardedFor;
    const phoneHash = await hmac(rateLimitSecret, `phone:${phone}`);
    const ipHash = ipAddress ? await hmac(rateLimitSecret, `ip:${ipAddress}`) : null;

    const { data: allowed, error: rateLimitError } = await adminClient.rpc(
      'consume_phone_login_rate_limit',
      { p_phone_hash: phoneHash, p_ip_hash: ipHash },
    );
    if (rateLimitError || typeof allowed !== 'boolean') {
      console.error('Phone sign-in rate limiter is unavailable.');
      return Response.json({ error: 'Phone sign-in is temporarily unavailable.' }, {
        status: 503,
        headers: corsHeaders,
      });
    }
    if (!allowed) {
      return Response.json({ error: 'Too many sign-in attempts. Please wait and try again.' }, {
        status: 429,
        headers: corsHeaders,
      });
    }

    // Also match the local 0XXXXXXXXX form, for profiles saved before numbers
    // were normalized.
    const storedForms = phone.startsWith('+233') ? [phone, `0${phone.slice(4)}`] : [phone];
    const { data: profiles, error: profileError } = await adminClient
      .from('profiles')
      .select('email')
      .in('phone', storedForms)
      .eq('is_active', true)
      .neq('email', '')
      .order('created_at', { ascending: true })
      .limit(MAX_ACCOUNTS_PER_PHONE);
    if (profileError) {
      console.error('Phone sign-in profile lookup is unavailable.');
      return Response.json({ error: 'Phone sign-in is temporarily unavailable.' }, {
        status: 503,
        headers: corsHeaders,
      });
    }

    // Families can share a number, so the password decides which account opens.
    // An unknown number still makes one attempt, to keep the timing similar.
    const emails = profiles?.length
      ? profiles.map(profile => profile.email as string)
      : [`${phoneHash}@invalid.invalid`];
    for (const email of emails) {
      const { data: authData, error: authError } = await authClient.auth.signInWithPassword({
        email,
        password,
      });
      if (!authError && authData.session) {
        return Response.json({
          access_token: authData.session.access_token,
          refresh_token: authData.session.refresh_token,
        }, { headers: corsHeaders });
      }
    }
    return invalidCredentials();
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : 'Phone sign-in failed unexpectedly.',
    );
    return Response.json({ error: 'Phone sign-in is temporarily unavailable.' }, {
      status: 503,
      headers: corsHeaders,
    });
  }
});
