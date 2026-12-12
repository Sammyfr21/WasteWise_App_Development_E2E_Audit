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
  } catch {
    // Environment variables may be supplied directly by CI or Expo.
  }
}

await readEnvFile();

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

if (!url || !key || url.includes('YOUR-PROJECT') || key.includes('YOUR-ANON-PUBLIC-KEY')) {
  console.error('Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY.');
  process.exit(1);
}

async function check(name, path, options = {}) {
  const response = await fetch(`${url.replace(/\/$/, '')}${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      ...(options.headers ?? {}),
    },
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${name}: HTTP ${response.status} ${text}`);
  }
  console.log(`PASS ${name}`);
  return text;
}

try {
  await check('Recycling centers table', '/rest/v1/recycling_centers?select=id&limit=1');
  await check('Profiles table', '/rest/v1/profiles?select=id&limit=1');
  await check('Payments table', '/rest/v1/payments?select=id&limit=1');
  await check('Notifications table', '/rest/v1/notifications?select=id&limit=1');
  console.log('Supabase backend base schema is reachable.');
} catch (error) {
  console.error(`FAIL ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
