# WasteWise — Supabase Setup Guide

This guide walks you through creating and configuring your Supabase backend for the WasteWise app.

---

## 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign in.
2. Click **New Project**.
3. Choose an organization, name it `wastewise`, pick a region close to Ghana (e.g. EU West), and set a strong database password.
4. Wait for the project to finish provisioning.

## 2. Get Your API Credentials

1. In Supabase → **Settings → API**.
2. Copy the **Project URL** and the **anon/public** key.
3. In `react_native_space`, copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Do not hard-code credentials in `src/lib/config.ts`. Never put a service-role key in the mobile app.

---

## Backend setup

Use a dedicated Supabase test project first. The repository migrations are:

1. Run `supabase_setup.sql` in the Supabase SQL Editor.
2. Run `supabase_production_hardening.sql`.
3. Run `supabase_phone_login_hardening.sql` to remove the public phone-to-email lookup, install server-side phone-login rate limiting, and set explicit search paths on project `SECURITY DEFINER` functions.
4. Run `supabase_launch_fixes.sql`. If you ever re-run one of the files above, run this one again afterward.
5. Deploy `supabase/functions/phone-password-sign-in` as an Edge Function with JWT verification enabled, for example: `supabase functions deploy phone-password-sign-in --project-ref <project-ref>`. Configure `PHONE_LOGIN_RATE_LIMIT_SECRET` as a random value of at least 32 bytes in the Edge Function secrets; keep it server-side and never add it to the app's `.env`.
6. Realtime for `waste_collection_requests`, `notifications`, `profiles`, `environmental_reports`, and `payments` is turned on by the second file. You can check it under **Database → Publications**.
7. Create the first admin by signing up normally in the app, then run this in the SQL Editor:
   `update public.profiles set role = 'admin' where email = 'you@example.com';`
8. Under **Authentication → URL Configuration → Redirect URLs**, add these, or password-reset emails will not open the app:
   - `abacusai1795922454://**` for the installed app (this is the `scheme` in `app.json`)
   - `exp://**` and `exps://**` while testing with Expo Go; remove them before launch
   - your website address followed by `/**`, if you publish the web version

9. Optional: turn on Mobile Money payments, described under **Mobile Money with Paystack** below.

Already have a live project? Run step 4, redeploy the function in step 5, and check step 8. Step 4 also converts saved phone numbers to the `+233` format and deletes unpaid charges that belong to cancelled or rejected requests.

## Mobile Money with Paystack

Until this is set up, the app hides the **Pay with Mobile Money** button and residents pay their collector as before.

1. Open a [Paystack](https://paystack.com) business account in Ghana. You can finish the setup in test mode before Paystack approves the account.
2. Run `supabase_online_payments.sql` in the SQL Editor, after the four files above.
3. Add the Paystack **secret key** (starts with `sk_test_` or `sk_live_`) as `PAYSTACK_SECRET_KEY` in the Edge Function secrets. Never put it in the app or in `.env`.
4. Deploy both functions:
   `supabase functions deploy paystack-payment --project-ref <project-ref>`
   `supabase functions deploy paystack-webhook --no-verify-jwt --project-ref <project-ref>`
5. In the Paystack dashboard, set the webhook URL to `https://<project-ref>.supabase.co/functions/v1/paystack-webhook`.
6. If Paystack shows a webhook signing secret (starts with `whsec_`), add it as `PAYSTACK_WEBHOOK_SECRET`.
7. If you publish the web version, add its address as `APP_WEB_ORIGINS`, for example `https://app.example.com`. Separate several addresses with commas.
8. Pay a small charge in test mode, then replace the test keys with the live ones and set the live webhook URL.

The amount always comes from the database, and a charge is marked paid only after the server confirms it with Paystack. If money arrives for a charge that was cancelled or already paid, admins get an **Online payment needs a refund** notification. Refunds are made in the Paystack dashboard.

## Verify the backend

After configuring `react_native_space/.env`, run:

```bash
cd react_native_space
node scripts/verify-supabase.mjs
yarn typecheck
npx expo-doctor
```

`backend:verify` checks REST access and the main application tables with the public anon key.
It does not replace role-based, live authentication, Storage, Realtime, or mobile-device testing.

## 3. Database Schema, Security Rules and Functions

These are defined only in the SQL files listed under **Backend setup**. `db_design.md` describes them.

---

## 4. Storage Buckets

`supabase_setup.sql` creates these buckets. Keep the first three private; the app creates time-limited signed URLs when it needs to display their images.

- `request-photos` — resident collection-request photos.
- `report-photos` — environmental-report photos.
- `collection-photos` — collector proof-of-collection photos.
- `avatars` — profile pictures (public read, with uploads restricted to the owner's folder).

These names match the current database design and application code. The SQL files also create the Storage policies; do not use public-read policies for resident or collection evidence. Images are limited to 5 MB, JPEG or PNG. If you already created the older `waste-images` or `report-images` buckets, migrate their objects and policies before deleting them.

---

## 5. Seed Data

First create auth users in Supabase Dashboard → Authentication → Users (Add user), then run this SQL to populate profiles and sample data. Replace the UUIDs with actual auth user IDs.

```sql
-- You need to create these users first in Auth → Users:
-- 10 residents, 5 collectors, 1 admin
-- Then use their UUIDs below.

-- Example: After creating users, update profiles:
-- (Assuming users are already created via the signup trigger)

-- Update 10 resident profiles
UPDATE profiles SET full_name='Kwame Asante', phone='+233241000001', address='15 Market St', community='Tarkwa', account_type='household' WHERE email='kwame.asante@example.com';
UPDATE profiles SET full_name='Ama Mensah', phone='+233241000002', address='22 Station Rd', community='Tarkwa', account_type='household' WHERE email='ama.mensah@example.com';
UPDATE profiles SET full_name='Kofi Boateng', phone='+233241000003', address='8 High St', community='Prestea', account_type='business' WHERE email='kofi.boateng@example.com';
UPDATE profiles SET full_name='Efua Adjei', phone='+233241000004', address='3 Beach Rd', community='Takoradi', account_type='household' WHERE email='efua.adjei@example.com';
UPDATE profiles SET full_name='Yaw Owusu', phone='+233241000005', address='45 Liberation Ave', community='Accra', account_type='household' WHERE email='yaw.owusu@example.com';
UPDATE profiles SET full_name='Akua Darko', phone='+233241000006', address='12 Kwame Nkrumah Ave', community='Accra', account_type='business' WHERE email='akua.darko@example.com';
UPDATE profiles SET full_name='Nana Agyeman', phone='+233241000007', address='7 Cape Coast Rd', community='Sekondi', account_type='household' WHERE email='nana.agyeman@example.com';
UPDATE profiles SET full_name='Abena Osei', phone='+233241000008', address='33 Bogoso Rd', community='Bogoso', account_type='household' WHERE email='abena.osei@example.com';
UPDATE profiles SET full_name='Kwesi Appiah', phone='+233241000009', address='19 Gold St', community='Tarkwa', account_type='household' WHERE email='kwesi.appiah@example.com';
UPDATE profiles SET full_name='Adwoa Frimpong', phone='+233241000010', address='5 University Rd', community='Tarkwa', account_type='household' WHERE email='adwoa.frimpong@example.com';

-- Update 5 collector profiles
UPDATE profiles SET full_name='Samuel Tetteh', phone='+233551000001', address='10 Collector Lane', community='Tarkwa', role='collector' WHERE email='samuel.tetteh@example.com';
UPDATE profiles SET full_name='Daniel Amoako', phone='+233551000002', address='4 Fleet Rd', community='Prestea', role='collector' WHERE email='daniel.amoako@example.com';
UPDATE profiles SET full_name='Emmanuel Ofori', phone='+233551000003', address='16 Service Rd', community='Takoradi', role='collector' WHERE email='emmanuel.ofori@example.com';
UPDATE profiles SET full_name='Isaac Mensah', phone='+233551000004', address='28 Accra Central', community='Accra', role='collector' WHERE email='isaac.mensah@example.com';
UPDATE profiles SET full_name='Patrick Quaye', phone='+233551000005', address='9 Waste Mgmt Ave', community='Sekondi', role='collector' WHERE email='patrick.quaye@example.com';

-- Update admin profile
UPDATE profiles SET full_name='Admin WasteWise', phone='+233201000000', address='WasteWise HQ, Tarkwa', community='Tarkwa', role='admin' WHERE email='admin@wastewise.com';

-- RECYCLING CENTERS
INSERT INTO recycling_centers (name, address, community, latitude, longitude, accepted_materials, opening_hours, phone, description) VALUES
('Tarkwa Green Center', '25 Mine Rd, Tarkwa', 'Tarkwa', 5.3018, -1.9930, '{plastic,paper,metal,glass}', '{"Monday":{"open":"08:00","close":"17:00"},"Tuesday":{"open":"08:00","close":"17:00"},"Wednesday":{"open":"08:00","close":"17:00"},"Thursday":{"open":"08:00","close":"17:00"},"Friday":{"open":"08:00","close":"17:00"}}', '+233240100100', 'Main recycling center in Tarkwa'),
('Prestea Eco Hub', '10 Main St, Prestea', 'Prestea', 5.4323, -2.1456, '{plastic,organic,e_waste}', '{"Monday":{"open":"07:00","close":"16:00"},"Tuesday":{"open":"07:00","close":"16:00"},"Wednesday":{"open":"07:00","close":"16:00"},"Thursday":{"open":"07:00","close":"16:00"},"Friday":{"open":"07:00","close":"16:00"},"Saturday":{"open":"09:00","close":"13:00"}}', '+233240100200', 'Community recycling point'),
('Takoradi Recycle Depot', '5 Harbour Rd, Takoradi', 'Takoradi', 4.8976, -1.7628, '{plastic,paper,metal,glass,e_waste}', '{"Monday":{"open":"08:00","close":"18:00"},"Tuesday":{"open":"08:00","close":"18:00"},"Wednesday":{"open":"08:00","close":"18:00"},"Thursday":{"open":"08:00","close":"18:00"},"Friday":{"open":"08:00","close":"18:00"},"Saturday":{"open":"08:00","close":"14:00"}}', '+233240100300', 'Large depot near the harbour'),
('Accra Waste Solutions', '100 Independence Ave, Accra', 'Accra', 5.5560, -0.1969, '{plastic,paper,metal,glass,organic,e_waste}', '{"Monday":{"open":"07:00","close":"19:00"},"Tuesday":{"open":"07:00","close":"19:00"},"Wednesday":{"open":"07:00","close":"19:00"},"Thursday":{"open":"07:00","close":"19:00"},"Friday":{"open":"07:00","close":"19:00"},"Saturday":{"open":"08:00","close":"16:00"},"Sunday":{"open":"10:00","close":"14:00"}}', '+233240100400', 'Full-service recycling facility'),
('Sekondi Drop-Off Point', '2 Fort Orange Rd, Sekondi', 'Sekondi', 4.9340, -1.7137, '{plastic,metal,glass}', '{"Monday":{"open":"08:00","close":"16:00"},"Tuesday":{"open":"08:00","close":"16:00"},"Wednesday":{"open":"08:00","close":"16:00"},"Thursday":{"open":"08:00","close":"16:00"},"Friday":{"open":"08:00","close":"16:00"}}', '+233240100500', 'Community drop-off location');
```

> **Tip:** After creating auth users and running the updates, you can insert sample requests, reports, payments and notifications manually or via the app.

---

## 6. Environment Variables

In `react_native_space`, copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` using the **Project URL** and **anon/public key** from Supabase → Settings → API. Restart Expo after changing `.env`. Never put a service-role key in the mobile app or commit your `.env` file. The app now reads these values from Expo's public environment variables.

---

## 7. Run the App

```bash
cd react_native_space
yarn install
yarn expo start
```

### Test Accounts

Create these users in Supabase Auth with passwords of your choice:

| Email | Role |
|---|---|
| admin@wastewise.com | admin |
| kwame.asante@example.com | resident |
| samuel.tetteh@example.com | collector |

Sign up each via the app or create them in Supabase Dashboard → Authentication → Users.

---

## Troubleshooting

- **"relation does not exist"** — Run the SQL files in the order listed under Backend setup.
- **Password reset link does not open the app** — Check the redirect URLs in Backend setup step 8.
- **Storage 403** — Run all four SQL files; they create the buckets and their policies.
- **Profile not created on signup** — Check the `on_auth_user_created` trigger exists.
