import { readFile } from 'node:fs/promises';
async function readEnvFile() {
  try {
    const content = await readFile('.env', 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (match && process.env[match[1]] === undefined) {
        process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
      }
    }
  } catch {}
}

await readEnvFile();
const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
if (!url || !key) throw new Error('Supabase environment credentials are missing');
const base = url.replace(/\/$/, '');
const headers = { apikey: key, 'Content-Type': 'application/json' };

async function request(name, path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers ?? {}) },
  });
  const text = await response.text();
  let body;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!response.ok) {
    throw new Error(`${name}: HTTP ${response.status} ${typeof body === 'string' ? body : JSON.stringify(body)}`);
  }
  return body;
}

async function pass(name) { console.log(`PASS ${name}`); }
async function fail(name, error) {
  console.error(`FAIL ${name}: ${error?.message ?? String(error)}`);
  process.exitCode = 1;
}

const residentEmail = process.env.TEST_RESIDENT_EMAIL?.trim();
const residentPassword = process.env.TEST_RESIDENT_PASSWORD?.trim();
if (!residentEmail || !residentPassword) throw new Error('TEST_RESIDENT_EMAIL and TEST_RESIDENT_PASSWORD are required');

let signup;
try {
  signup = await request('Resident sign-in', '/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: JSON.stringify({
      email: residentEmail,
      password: residentPassword,
    }),
  });
} catch (signInError) {
  const creation = await request('Resident test account setup', '/auth/v1/signup', {
    method: 'POST',
    body: JSON.stringify({
      email: residentEmail,
      password: residentPassword,
      data: {
        full_name: 'WasteWise Resident Test',
        phone: '0500000000',
        address: 'Automated Test Address',
        community: 'Tarkwa',
        account_type: 'household',
      },
    }),
  }).catch(() => null);

  if (creation?.access_token) {
    signup = creation;
  } else {
    throw new Error(
      `Sign-in failed and account setup could not create an authenticated session. ${String(signInError.message)}`
    );
  }
}

await pass('Resident authentication sign-in');

const uid = signup.user.id;
const authHeaders = { Authorization: `Bearer ${signup.access_token}` };
let profile;
try {
  profile = await request('Resident profile read', `/rest/v1/profiles?select=*&id=eq.${uid}`, { headers: authHeaders });
  if (!profile?.[0] || profile[0].role !== 'resident') throw new Error('Resident profile was not created correctly');
  await pass('Profile trigger and resident role');
} catch (error) {
  await fail('Profile trigger and resident profile read', error);
}

try {
  const ownRequests = await request(
    'Resident collection request read',
    `/rest/v1/waste_collection_requests?select=id,request_reference,status&user_id=eq.${uid}&limit=5`,
    { headers: authHeaders },
  );
  await pass(`Resident collection request RLS read (${ownRequests.length} records)`);
} catch (error) {
  await fail('Resident collection request RLS read', error);
}

try {
  const ownReports = await request(
    'Resident environmental report read',
    `/rest/v1/environmental_reports?select=id,report_reference,status&user_id=eq.${uid}&limit=5`,
    { headers: authHeaders },
  );
  await pass(`Resident environmental report RLS read (${ownReports.length} records)`);
} catch (error) {
  await fail('Resident environmental report RLS read', error);
}

try {
  await request('Unauthorized admin RPC rejection', '/rest/v1/rpc/admin_overview', {
    method: 'POST',
    headers: authHeaders,
    body: '{}',
  });
  await fail('Unauthorized admin RPC rejection', 'RPC unexpectedly succeeded');
} catch (error) {
  if (String(error.message).includes('Admin authorization required')) await pass('Unauthorized admin RPC rejection');
  else await fail('Unauthorized admin RPC rejection', error);
}
