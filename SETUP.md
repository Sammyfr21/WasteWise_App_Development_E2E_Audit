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
2. Run `supabase_production_hardening.sql` afterward.
3. Run `supabase_phone_login_hardening.sql` to remove the public phone-to-email lookup, install server-side phone-login rate limiting, and set explicit search paths on project `SECURITY DEFINER` functions.
4. Deploy `supabase/functions/phone-password-sign-in` as an Edge Function with JWT verification enabled, for example: `supabase functions deploy phone-password-sign-in --project-ref <project-ref>`. Configure `PHONE_LOGIN_RATE_LIMIT_SECRET` as a random value of at least 32 bytes in the Edge Function secrets; keep it server-side and never add it to the app's `.env`.
5. Enable Realtime in **Database → Publications** for `waste_collection_requests`, `notifications`, `profiles`, `environmental_reports`, and `payments`, or run the migration, which adds these tables.
6. Create the first admin by signing up normally, then run:
   `update public.profiles set role = 'admin' where email = 'you@example.com';`
7. Add the app URL and redirect URLs under **Authentication → URL Configuration**.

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

## 3. Database Schema

Run the following SQL in **Supabase → SQL Editor → New Query**.

### 3.1 Enable Required Extensions

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

### 3.2 Create Tables

```sql
-- PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  community TEXT NOT NULL DEFAULT 'Tarkwa' CHECK (community IN ('Tarkwa','Prestea','Takoradi','Accra','Sekondi','Bogoso')),
  account_type TEXT NOT NULL DEFAULT 'household' CHECK (account_type IN ('household','business')),
  role TEXT NOT NULL DEFAULT 'resident' CHECK (role IN ('resident','collector','admin')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  avatar_url TEXT,
  notification_prefs JSONB NOT NULL DEFAULT '{"request":true,"report":true,"payment":true}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- WASTE COLLECTION REQUESTS
CREATE TABLE public.waste_collection_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_reference TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  collector_id UUID REFERENCES public.profiles(id),
  waste_category TEXT NOT NULL DEFAULT 'general' CHECK (waste_category IN ('plastic','paper','metal','glass','organic','general','e_waste','mixed')),
  waste_description TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  address TEXT NOT NULL DEFAULT '',
  community TEXT NOT NULL DEFAULT 'Tarkwa',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  preferred_date DATE NOT NULL DEFAULT CURRENT_DATE,
  preferred_time_slot TEXT NOT NULL DEFAULT 'morning' CHECK (preferred_time_slot IN ('morning','midday','afternoon')),
  estimated_time TEXT,
  additional_instructions TEXT,
  photo_path TEXT,
  collection_photo_path TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','assigned','on_the_way','in_progress','collected','completed','cancelled','rejected')),
  accepted_at TIMESTAMPTZ,
  rejection_reason TEXT,
  cancellation_reason TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- COLLECTION STATUS HISTORY
CREATE TABLE public.collection_status_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID REFERENCES public.waste_collection_requests(id) ON DELETE CASCADE,
  report_id UUID REFERENCES public.environmental_reports(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT,
  is_problem BOOLEAN DEFAULT false,
  changed_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ENVIRONMENTAL REPORTS
CREATE TABLE public.environmental_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_reference TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  category TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('illegal_dumping','overflowing_bin','uncollected_waste','dirty_area','blocked_drainage','other')),
  description TEXT NOT NULL DEFAULT '',
  photo_path TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  address TEXT NOT NULL DEFAULT '',
  community TEXT NOT NULL DEFAULT 'Tarkwa',
  observed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','under_review','assigned','in_progress','resolved','rejected')),
  assigned_to UUID REFERENCES public.profiles(id),
  resolution_notes TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RECYCLING CENTERS
CREATE TABLE public.recycling_centers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  community TEXT NOT NULL DEFAULT 'Tarkwa',
  latitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  accepted_materials TEXT[] NOT NULL DEFAULT '{}',
  opening_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  phone TEXT,
  email TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- PAYMENTS
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  request_id UUID NOT NULL REFERENCES public.waste_collection_requests(id),
  amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'GHS',
  payment_method TEXT CHECK (payment_method IN ('mobile_money','cash','card')),
  transaction_reference TEXT,
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','pending','paid','failed','refunded')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- NOTIFICATIONS
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT NOT NULL DEFAULT 'announcement' CHECK (notification_type IN ('request','report','payment','announcement')),
  is_read BOOLEAN NOT NULL DEFAULT false,
  related_request_id UUID REFERENCES public.waste_collection_requests(id),
  related_report_id UUID REFERENCES public.environmental_reports(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- FEEDBACK
CREATE TABLE public.feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  request_id UUID NOT NULL REFERENCES public.waste_collection_requests(id),
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

> **Note:** Run the `environmental_reports` table creation BEFORE `collection_status_history`, since `collection_status_history` references it.

### 3.3 Indexes

```sql
CREATE INDEX idx_requests_user ON waste_collection_requests(user_id);
CREATE INDEX idx_requests_collector ON waste_collection_requests(collector_id);
CREATE INDEX idx_requests_status ON waste_collection_requests(status);
CREATE INDEX idx_reports_user ON environmental_reports(user_id);
CREATE INDEX idx_reports_status ON environmental_reports(status);
CREATE INDEX idx_payments_user ON payments(user_id);
CREATE INDEX idx_payments_status ON payments(payment_status);
CREATE INDEX idx_notifications_user ON notifications(user_id);
```

---

## 4. Row-Level Security (RLS)

```sql
-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE waste_collection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE environmental_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE recycling_centers ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user's role
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- PROFILES
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (id = auth.uid());
CREATE POLICY "Admins can view all profiles" ON profiles FOR SELECT USING (get_user_role() = 'admin');
CREATE POLICY "Admins can update all profiles" ON profiles FOR UPDATE USING (get_user_role() = 'admin');
CREATE POLICY "Collectors see assigned customer profiles" ON profiles FOR SELECT USING (
  id IN (SELECT user_id FROM waste_collection_requests WHERE collector_id = auth.uid())
);

-- WASTE COLLECTION REQUESTS
CREATE POLICY "Residents see own requests" ON waste_collection_requests FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Residents create requests" ON waste_collection_requests FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Residents update own requests" ON waste_collection_requests FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "Collectors see assigned requests" ON waste_collection_requests FOR SELECT USING (collector_id = auth.uid());
CREATE POLICY "Collectors update assigned" ON waste_collection_requests FOR UPDATE USING (collector_id = auth.uid());
CREATE POLICY "Admins full access requests" ON waste_collection_requests FOR ALL USING (get_user_role() = 'admin');

-- STATUS HISTORY
CREATE POLICY "Users see own history" ON collection_status_history FOR SELECT USING (
  request_id IN (SELECT id FROM waste_collection_requests WHERE user_id = auth.uid() OR collector_id = auth.uid())
  OR report_id IN (SELECT id FROM environmental_reports WHERE user_id = auth.uid())
);
CREATE POLICY "Authenticated insert history" ON collection_status_history FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Admins full access history" ON collection_status_history FOR ALL USING (get_user_role() = 'admin');

-- ENVIRONMENTAL REPORTS
CREATE POLICY "Residents see own reports" ON environmental_reports FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Residents create reports" ON environmental_reports FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Assigned collectors see reports" ON environmental_reports FOR SELECT USING (assigned_to = auth.uid());
CREATE POLICY "Admins full access reports" ON environmental_reports FOR ALL USING (get_user_role() = 'admin');

-- RECYCLING CENTERS — public read
CREATE POLICY "Anyone can view centers" ON recycling_centers FOR SELECT USING (true);
CREATE POLICY "Admins manage centers" ON recycling_centers FOR ALL USING (get_user_role() = 'admin');

-- PAYMENTS
CREATE POLICY "Users see own payments" ON payments FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Admins full access payments" ON payments FOR ALL USING (get_user_role() = 'admin');

-- NOTIFICATIONS
CREATE POLICY "Users see own notifications" ON notifications FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users update own notifications" ON notifications FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "Admins manage notifications" ON notifications FOR ALL USING (get_user_role() = 'admin');

-- FEEDBACK
CREATE POLICY "Users see own feedback" ON feedback FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users create feedback" ON feedback FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admins see all feedback" ON feedback FOR SELECT USING (get_user_role() = 'admin');
```

---

## 5. Database Functions & Triggers

### Auto-create profile on signup

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'resident')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

### Generate reference numbers

```sql
CREATE OR REPLACE FUNCTION public.generate_request_reference()
RETURNS TRIGGER AS $$
BEGIN
  NEW.request_reference := 'WCR-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM()*9999+1)::TEXT, 4, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_request_reference
  BEFORE INSERT ON waste_collection_requests
  FOR EACH ROW WHEN (NEW.request_reference IS NULL OR NEW.request_reference = '')
  EXECUTE FUNCTION generate_request_reference();

CREATE OR REPLACE FUNCTION public.generate_report_reference()
RETURNS TRIGGER AS $$
BEGIN
  NEW.report_reference := 'ENV-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM()*9999+1)::TEXT, 4, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_report_reference
  BEFORE INSERT ON environmental_reports
  FOR EACH ROW WHEN (NEW.report_reference IS NULL OR NEW.report_reference = '')
  EXECUTE FUNCTION generate_report_reference();
```

### Auto-create payment on request approval

```sql
CREATE OR REPLACE FUNCTION public.create_payment_on_approval()
RETURNS TRIGGER AS $$
DECLARE
  base_price NUMERIC := 15.00;
BEGIN
  IF NEW.status = 'approved' AND OLD.status = 'pending' THEN
    INSERT INTO payments (user_id, request_id, amount)
    VALUES (NEW.user_id, NEW.id, base_price * NEW.quantity)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_request_approved
  AFTER UPDATE ON waste_collection_requests
  FOR EACH ROW EXECUTE FUNCTION create_payment_on_approval();
```

### Admin overview RPC

```sql
CREATE OR REPLACE FUNCTION public.admin_overview()
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'total_users', (SELECT count(*) FROM profiles WHERE role = 'resident'),
    'total_collectors', (SELECT count(*) FROM profiles WHERE role = 'collector'),
    'total_requests', (SELECT count(*) FROM waste_collection_requests),
    'pending', (SELECT count(*) FROM waste_collection_requests WHERE status = 'pending'),
    'active', (SELECT count(*) FROM waste_collection_requests WHERE status IN ('approved','assigned','on_the_way','in_progress','collected')),
    'completed', (SELECT count(*) FROM waste_collection_requests WHERE status = 'completed'),
    'reports', (SELECT count(*) FROM environmental_reports WHERE status IN ('submitted','under_review')),
    'total_paid', (SELECT COALESCE(sum(amount),0) FROM payments WHERE payment_status = 'paid'),
    'outstanding', (SELECT COALESCE(sum(amount),0) FROM payments WHERE payment_status IN ('unpaid','pending')),
    'recent_activity', (
      SELECT COALESCE(json_agg(t), '[]'::json) FROM (
        SELECT 'request' as kind, r.id, r.request_reference as reference, r.status, p.full_name as actor_name, r.updated_at as created_at
        FROM waste_collection_requests r JOIN profiles p ON r.user_id = p.id
        UNION ALL
        SELECT 'report', e.id, e.report_reference, e.status, p.full_name, e.updated_at
        FROM environmental_reports e JOIN profiles p ON e.user_id = p.id
        ORDER BY created_at DESC LIMIT 10
      ) t
    )
  ) INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

## 6. Storage Buckets

Create the following buckets in **Supabase → Storage**. Keep the first three private; the app creates time-limited signed URLs when it needs to display their images.

- `request-photos` — resident collection-request photos.
- `report-photos` — environmental-report photos.
- `collection-photos` — collector proof-of-collection photos.
- `avatars` — profile pictures (public read, with uploads restricted to the owner's folder).

These names match the current database design and application code. Apply the bucket-specific Storage policies described in `db_design.md`; do not use public-read policies for resident or collection evidence. Configure image limits to 5 MB and allow JPEG/PNG only. If you already created the older `waste-images` or `report-images` buckets, migrate their objects and policies before deleting them.

---

## 7. Seed Data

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

## 8. Environment Variables

In `react_native_space`, copy `.env.example` to `.env` and set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` using the **Project URL** and **anon/public key** from Supabase → Settings → API. Restart Expo after changing `.env`. Never put a service-role key in the mobile app or commit your `.env` file. The app now reads these values from Expo's public environment variables.

---

## 9. Run the App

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

- **"relation does not exist"** — Run the schema SQL in order (extensions → tables → indexes → RLS → functions).
- **RLS errors** — Make sure the `get_user_role()` function is created before the policies.
- **Storage 403** — Add the storage policies and ensure buckets exist.
- **Profile not created on signup** — Check the `on_auth_user_created` trigger exists.
