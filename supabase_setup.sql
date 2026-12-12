-- =====================================================================
-- WasteWise — Complete Supabase Database Setup & Migration Script
-- Run this script in the Supabase SQL Editor (Database → SQL Editor)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. EXTENSIONS & TYPES / ENUMS
-- ---------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop existing types if resetting (optional, commented out)
-- DROP TYPE IF EXISTS user_role, account_type, community, waste_category, time_slot, request_status, report_category, report_status, payment_status, payment_method, notification_type CASCADE;

DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('resident', 'collector', 'admin');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE account_type AS ENUM ('household', 'business');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE community AS ENUM ('Tarkwa', 'Prestea', 'Takoradi', 'Accra', 'Sekondi', 'Bogoso');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE waste_category AS ENUM ('plastic', 'paper', 'metal', 'glass', 'organic', 'general', 'e_waste', 'mixed');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE time_slot AS ENUM ('morning', 'midday', 'afternoon');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE request_status AS ENUM ('pending', 'approved', 'assigned', 'on_the_way', 'in_progress', 'collected', 'completed', 'cancelled', 'rejected');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE report_category AS ENUM ('illegal_dumping', 'overflowing_bin', 'uncollected_waste', 'dirty_area', 'blocked_drainage', 'other');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE report_status AS ENUM ('submitted', 'under_review', 'assigned', 'in_progress', 'resolved', 'rejected');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE payment_status AS ENUM ('unpaid', 'pending', 'paid', 'failed', 'refunded');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE payment_method AS ENUM ('mobile_money', 'cash', 'card');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE notification_type AS ENUM ('request', 'report', 'payment', 'announcement');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ---------------------------------------------------------------------
-- 2. TABLES & CONSTRAINTS
-- ---------------------------------------------------------------------

-- PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  community community NOT NULL DEFAULT 'Tarkwa',
  account_type account_type NOT NULL DEFAULT 'household',
  role user_role NOT NULL DEFAULT 'resident',
  is_active BOOLEAN NOT NULL DEFAULT true,
  avatar_url TEXT,
  notification_prefs JSONB NOT NULL DEFAULT '{"request":true,"report":true,"payment":true}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- REFERENCE COUNTERS FOR CONCURRENCY-SAFE SEQUENCES
CREATE TABLE IF NOT EXISTS public.reference_counters (
  kind TEXT NOT NULL,
  year INT NOT NULL,
  last_value INT NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, year)
);

-- WASTE COLLECTION REQUESTS
CREATE TABLE IF NOT EXISTS public.waste_collection_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_reference TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  collector_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  waste_category waste_category NOT NULL DEFAULT 'general',
  waste_description TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0 AND quantity <= 50),
  address TEXT NOT NULL DEFAULT '',
  community community NOT NULL DEFAULT 'Tarkwa',
  latitude DOUBLE PRECISION CHECK (latitude >= -90 AND latitude <= 90),
  longitude DOUBLE PRECISION CHECK (longitude >= -180 AND longitude <= 180),
  preferred_date DATE NOT NULL DEFAULT CURRENT_DATE,
  preferred_time_slot time_slot NOT NULL DEFAULT 'morning',
  estimated_time TEXT,
  additional_instructions TEXT,
  photo_path TEXT,
  collection_photo_path TEXT,
  status request_status NOT NULL DEFAULT 'pending',
  accepted_at TIMESTAMPTZ,
  rejection_reason TEXT,
  cancellation_reason TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ENVIRONMENTAL REPORTS
CREATE TABLE IF NOT EXISTS public.environmental_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_reference TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category report_category NOT NULL DEFAULT 'other',
  description TEXT NOT NULL DEFAULT '',
  photo_path TEXT,
  latitude DOUBLE PRECISION CHECK (latitude >= -90 AND latitude <= 90),
  longitude DOUBLE PRECISION CHECK (longitude >= -180 AND longitude <= 180),
  address TEXT NOT NULL DEFAULT '',
  community community NOT NULL DEFAULT 'Tarkwa',
  observed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status report_status NOT NULL DEFAULT 'submitted',
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolution_notes TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- COLLECTION STATUS HISTORY
CREATE TABLE IF NOT EXISTS public.collection_status_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID REFERENCES public.waste_collection_requests(id) ON DELETE CASCADE,
  report_id UUID REFERENCES public.environmental_reports(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT,
  is_problem BOOLEAN DEFAULT false,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- REPORT STATUS HISTORY
CREATE TABLE IF NOT EXISTS public.report_status_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_id UUID NOT NULL REFERENCES public.environmental_reports(id) ON DELETE CASCADE,
  status report_status NOT NULL,
  note TEXT,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RECYCLING CENTERS
CREATE TABLE IF NOT EXISTS public.recycling_centers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  community community NOT NULL DEFAULT 'Tarkwa',
  latitude DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (latitude >= -90 AND latitude <= 90),
  longitude DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (longitude >= -180 AND longitude <= 180),
  accepted_materials TEXT[] NOT NULL DEFAULT '{}',
  opening_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  phone TEXT,
  email TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- PAYMENTS
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_id UUID NOT NULL UNIQUE REFERENCES public.waste_collection_requests(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'GHS',
  payment_method payment_method,
  transaction_reference TEXT UNIQUE,
  payment_status payment_status NOT NULL DEFAULT 'unpaid',
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type notification_type NOT NULL DEFAULT 'announcement',
  is_read BOOLEAN NOT NULL DEFAULT false,
  related_request_id UUID REFERENCES public.waste_collection_requests(id) ON DELETE SET NULL,
  related_report_id UUID REFERENCES public.environmental_reports(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- FEEDBACK
CREATE TABLE IF NOT EXISTS public.feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_id UUID NOT NULL UNIQUE REFERENCES public.waste_collection_requests(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ANNOUNCEMENTS
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'resident', 'collector')),
  recipients_count INT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- 3. INDEXES
-- ---------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_community ON public.profiles(community);

CREATE INDEX IF NOT EXISTS idx_requests_user ON public.waste_collection_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_requests_collector ON public.waste_collection_requests(collector_id);
CREATE INDEX IF NOT EXISTS idx_requests_status ON public.waste_collection_requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_schedule ON public.waste_collection_requests(preferred_date, community, preferred_time_slot);

CREATE INDEX IF NOT EXISTS idx_reports_user ON public.environmental_reports(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_status ON public.environmental_reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_category ON public.environmental_reports(category);

CREATE INDEX IF NOT EXISTS idx_status_history_req ON public.collection_status_history(request_id, created_at);
CREATE INDEX IF NOT EXISTS idx_report_history_rpt ON public.report_status_history(report_id, created_at);

CREATE INDEX IF NOT EXISTS idx_payments_user ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(payment_status);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read, created_at DESC);

-- ---------------------------------------------------------------------
-- 4. HELPER FUNCTIONS & RPC DEFINITIONS
-- ---------------------------------------------------------------------

-- Check if current authenticated user has admin role
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Get current user role
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT AS $$
  SELECT role::text FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Concurrency-safe reference number generator: (WW-YYYY-00001 or RPT-YYYY-00001)
CREATE OR REPLACE FUNCTION public.next_reference(p_kind TEXT)
RETURNS TEXT AS $$
DECLARE
  v_year INT := EXTRACT(YEAR FROM CURRENT_DATE)::INT;
  v_val INT;
BEGIN
  INSERT INTO public.reference_counters (kind, year, last_value)
  VALUES (p_kind, v_year, 1)
  ON CONFLICT (kind, year)
  DO UPDATE SET last_value = reference_counters.last_value + 1
  RETURNING last_value INTO v_val;

  RETURN p_kind || '-' || v_year::text || '-' || LPAD(v_val::text, 5, '0');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Retrieve profile email for login by phone number
CREATE OR REPLACE FUNCTION public.email_for_phone(p_phone TEXT)
RETURNS TEXT AS $$
  SELECT email FROM public.profiles
  WHERE phone = p_phone AND is_active = true
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Calculate slot availability for date range
CREATE OR REPLACE FUNCTION public.get_slot_availability(p_community community, p_from DATE, p_to DATE)
RETURNS TABLE(date DATE, slot time_slot, booked INT, available BOOLEAN) AS $$
BEGIN
  RETURN QUERY
  WITH dates AS (
    SELECT generate_series(p_from, p_to, '1 day'::interval)::date AS d
  ),
  slots AS (
    SELECT unnest(ARRAY['morning', 'midday', 'afternoon']::time_slot[]) AS s
  ),
  grid AS (
    SELECT d.d AS g_date, s.s AS g_slot FROM dates d CROSS JOIN slots s
  ),
  counts AS (
    SELECT preferred_date, preferred_time_slot, count(*)::int AS cnt
    FROM public.waste_collection_requests
    WHERE community = p_community
      AND preferred_date BETWEEN p_from AND p_to
      AND status NOT IN ('cancelled', 'rejected')
    GROUP BY preferred_date, preferred_time_slot
  )
  SELECT
    g.g_date AS date,
    g.g_slot AS slot,
    COALESCE(c.cnt, 0) AS booked,
    (EXTRACT(ISODOW FROM g.g_date) != 7 AND COALESCE(c.cnt, 0) < 10) AS available
  FROM grid g
  LEFT JOIN counts c ON g.g_date = c.preferred_date AND g.g_slot = c.preferred_time_slot
  ORDER BY g.g_date, g.g_slot;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Serialize capacity checks so simultaneous requests cannot overbook a slot.
CREATE OR REPLACE FUNCTION public.assert_collection_slot_available(
  p_community public.community,
  p_date DATE,
  p_slot public.time_slot,
  p_exclude_request_id UUID DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
  v_count INT;
BEGIN
  IF p_date <= CURRENT_DATE OR p_date > CURRENT_DATE + 30 THEN
    RAISE EXCEPTION 'Choose a collection date from tomorrow through the next 30 days';
  END IF;
  IF EXTRACT(ISODOW FROM p_date) = 7 THEN
    RAISE EXCEPTION 'Collections are not available on Sundays';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(
    'wastewise-slot:' || p_community::text || ':' || p_date::text || ':' || p_slot::text,
    0
  ));

  SELECT count(*) INTO v_count
  FROM public.waste_collection_requests
  WHERE community = p_community
    AND preferred_date = p_date
    AND preferred_time_slot = p_slot
    AND status NOT IN ('cancelled', 'rejected')
    AND (p_exclude_request_id IS NULL OR id <> p_exclude_request_id);

  IF v_count >= 10 THEN
    RAISE EXCEPTION 'Selected time slot is fully booked';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.assert_collection_slot_available(public.community, DATE, public.time_slot, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assert_collection_slot_available(public.community, DATE, public.time_slot, UUID) TO authenticated;

-- Return only the contact fields needed by either participant in a request.
CREATE OR REPLACE FUNCTION public.get_request_contacts(p_request_ids UUID[])
RETURNS TABLE(request_id UUID, full_name TEXT, phone TEXT, avatar_url TEXT) AS $$
  SELECT r.id,
         CASE WHEN r.user_id = auth.uid() THEN collector.full_name ELSE customer.full_name END,
         CASE WHEN r.user_id = auth.uid() THEN collector.phone ELSE customer.phone END,
         CASE WHEN r.user_id = auth.uid() THEN collector.avatar_url ELSE customer.avatar_url END
  FROM public.waste_collection_requests r
  LEFT JOIN public.profiles customer ON customer.id = r.user_id
  LEFT JOIN public.profiles collector ON collector.id = r.collector_id
  WHERE auth.uid() IS NOT NULL
    AND r.id = ANY(COALESCE(p_request_ids, '{}'::UUID[]))
    AND (r.user_id = auth.uid() OR r.collector_id = auth.uid());
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

REVOKE ALL ON FUNCTION public.get_request_contacts(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_request_contacts(UUID[]) TO authenticated;

-- Cancel a request
CREATE OR REPLACE FUNCTION public.cancel_request(p_request_id UUID, p_reason TEXT)
RETURNS VOID AS $$
DECLARE
  v_req public.waste_collection_requests%ROWTYPE;
BEGIN
  SELECT * INTO v_req FROM public.waste_collection_requests WHERE id = p_request_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found';
  END IF;

  IF v_req.status IN ('completed', 'cancelled', 'rejected') THEN
    RAISE EXCEPTION 'Cannot cancel a finalized request';
  END IF;

  IF NOT (public.is_admin() OR v_req.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized to cancel this request';
  END IF;

  UPDATE public.waste_collection_requests
  SET status = 'cancelled', cancellation_reason = p_reason, updated_at = now()
  WHERE id = p_request_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Reschedule a request
CREATE OR REPLACE FUNCTION public.reschedule_request(p_request_id UUID, p_date DATE, p_slot time_slot)
RETURNS VOID AS $$
DECLARE
  v_req public.waste_collection_requests%ROWTYPE;
BEGIN
  SELECT * INTO v_req FROM public.waste_collection_requests WHERE id = p_request_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;

  IF v_req.status IN ('completed', 'cancelled', 'rejected', 'collected') THEN
    RAISE EXCEPTION 'Cannot reschedule a finalized or completed request';
  END IF;

  IF NOT (public.is_admin() OR v_req.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized to reschedule this request';
  END IF;

  PERFORM public.assert_collection_slot_available(v_req.community, p_date, p_slot, p_request_id);

  UPDATE public.waste_collection_requests
  SET preferred_date = p_date, preferred_time_slot = p_slot, updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.collection_status_history (request_id, status, note, changed_by)
  VALUES (p_request_id, v_req.status::text, 'Rescheduled to ' || p_date::text || ' (' || p_slot::text || ')', auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin approve request
CREATE OR REPLACE FUNCTION public.admin_approve_request(p_request_id UUID, p_estimated_time TEXT DEFAULT NULL)
RETURNS VOID AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;

  UPDATE public.waste_collection_requests
  SET status = 'approved', estimated_time = p_estimated_time, updated_at = now()
  WHERE id = p_request_id AND status = 'pending';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin reject request
CREATE OR REPLACE FUNCTION public.admin_reject_request(p_request_id UUID, p_reason TEXT)
RETURNS VOID AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;

  UPDATE public.waste_collection_requests
  SET status = 'rejected', rejection_reason = p_reason, updated_at = now()
  WHERE id = p_request_id AND status NOT IN ('completed', 'cancelled');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin assign collector
CREATE OR REPLACE FUNCTION public.admin_assign_collector(p_request_id UUID, p_collector_id UUID)
RETURNS VOID AS $$
DECLARE
  v_role user_role;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = p_collector_id AND is_active = true;
  IF v_role IS NULL OR v_role != 'collector' THEN
    RAISE EXCEPTION 'Target profile is not an active collector';
  END IF;

  UPDATE public.waste_collection_requests
  SET collector_id = p_collector_id, status = 'assigned', accepted_at = NULL, updated_at = now()
  WHERE id = p_request_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Collector update status transition
CREATE OR REPLACE FUNCTION public.collector_update_status(
  p_request_id UUID,
  p_action TEXT,
  p_photo_path TEXT DEFAULT NULL,
  p_note TEXT DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
  v_req public.waste_collection_requests%ROWTYPE;
  v_new_status request_status;
BEGIN
  SELECT * INTO v_req FROM public.waste_collection_requests WHERE id = p_request_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;

  IF v_req.collector_id != auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the assigned collector can update this job';
  END IF;

  IF p_action = 'accept' THEN
    v_new_status := 'assigned';
    UPDATE public.waste_collection_requests SET accepted_at = now(), updated_at = now() WHERE id = p_request_id;
  ELSIF p_action = 'on_the_way' THEN
    v_new_status := 'on_the_way';
  ELSIF p_action = 'start' THEN
    v_new_status := 'in_progress';
  ELSIF p_action = 'collected' THEN
    IF p_photo_path IS NULL OR trim(p_photo_path) = '' THEN
      RAISE EXCEPTION 'Proof photo required to mark as collected';
    END IF;
    v_new_status := 'collected';
    UPDATE public.waste_collection_requests SET collection_photo_path = p_photo_path, updated_at = now() WHERE id = p_request_id;
  ELSIF p_action = 'complete' THEN
    v_new_status := 'completed';
    UPDATE public.waste_collection_requests SET completed_at = now(), updated_at = now() WHERE id = p_request_id;
  ELSE
    RAISE EXCEPTION 'Invalid status action %', p_action;
  END IF;

  UPDATE public.waste_collection_requests SET status = v_new_status, updated_at = now() WHERE id = p_request_id;

  INSERT INTO public.collection_status_history (request_id, status, note, changed_by)
  VALUES (p_request_id, v_new_status::text, p_note, auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Collector add note
CREATE OR REPLACE FUNCTION public.collector_add_note(p_request_id UUID, p_note TEXT, p_is_problem BOOLEAN DEFAULT false)
RETURNS VOID AS $$
DECLARE
  v_req public.waste_collection_requests%ROWTYPE;
BEGIN
  SELECT * INTO v_req FROM public.waste_collection_requests WHERE id = p_request_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;

  INSERT INTO public.collection_status_history (request_id, status, note, is_problem, changed_by)
  VALUES (p_request_id, v_req.status::text, p_note, p_is_problem, auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin set role
CREATE OR REPLACE FUNCTION public.admin_set_role(p_user_id UUID, p_role user_role)
RETURNS VOID AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;

  IF p_user_id = auth.uid() AND p_role != 'admin' THEN
    RAISE EXCEPTION 'Admins cannot demote themselves';
  END IF;

  UPDATE public.profiles SET role = p_role, updated_at = now() WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin set active state
CREATE OR REPLACE FUNCTION public.admin_set_active(p_user_id UUID, p_active BOOLEAN)
RETURNS VOID AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;

  UPDATE public.profiles SET is_active = p_active, updated_at = now() WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin update report
CREATE OR REPLACE FUNCTION public.admin_update_report(
  p_report_id UUID,
  p_status report_status,
  p_assigned_to UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
) RETURNS VOID AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;

  UPDATE public.environmental_reports
  SET status = p_status,
      assigned_to = p_assigned_to,
      resolution_notes = p_notes,
      resolved_at = CASE WHEN p_status = 'resolved' THEN now() ELSE resolved_at END,
      updated_at = now()
  WHERE id = p_report_id;

  INSERT INTO public.report_status_history (report_id, status, note, changed_by)
  VALUES (p_report_id, p_status, p_notes, auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin record payment
CREATE OR REPLACE FUNCTION public.admin_record_payment(
  p_payment_id UUID,
  p_method payment_method,
  p_reference TEXT DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
  v_ref TEXT := p_reference;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;

  IF v_ref IS NULL OR trim(v_ref) = '' THEN
    v_ref := 'CASH-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM()*9999+1)::TEXT, 4, '0');
  END IF;

  UPDATE public.payments
  SET payment_method = p_method,
      transaction_reference = v_ref,
      payment_status = 'paid',
      paid_at = now(),
      updated_at = now()
  WHERE id = p_payment_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin set payment status
CREATE OR REPLACE FUNCTION public.admin_set_payment_status(p_payment_id UUID, p_status payment_status)
RETURNS VOID AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;

  UPDATE public.payments
  SET payment_status = p_status, updated_at = now()
  WHERE id = p_payment_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin send announcement
CREATE OR REPLACE FUNCTION public.send_announcement(p_title TEXT, p_message TEXT, p_audience TEXT DEFAULT 'all')
RETURNS INT AS $$
DECLARE
  v_count INT := 0;
  v_rec record;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;
  IF p_audience NOT IN ('all', 'resident', 'collector', 'admin') THEN
    RAISE EXCEPTION 'Invalid announcement audience';
  END IF;
  IF btrim(COALESCE(p_title, '')) = '' OR btrim(COALESCE(p_message, '')) = '' THEN
    RAISE EXCEPTION 'Announcement title and message are required';
  END IF;

  FOR v_rec IN
    SELECT id FROM public.profiles
    WHERE is_active = true
      AND (
        p_audience = 'all'
        OR (p_audience = 'resident' AND role = 'resident')
        OR (p_audience = 'collector' AND role = 'collector')
        OR (p_audience = 'admin' AND role = 'admin')
      )
  LOOP
    INSERT INTO public.notifications (user_id, title, message, notification_type)
    VALUES (v_rec.id, p_title, p_message, 'announcement');
    v_count := v_count + 1;
  END LOOP;

  INSERT INTO public.announcements (title, message, audience, recipients_count, created_by)
  VALUES (p_title, p_message, p_audience, v_count, auth.uid());

  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin overview RPC
CREATE OR REPLACE FUNCTION public.admin_overview()
RETURNS JSONB AS $$
DECLARE
  result JSONB;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;

  SELECT jsonb_build_object(
    'total_users', (SELECT count(*) FROM public.profiles WHERE role = 'resident'),
    'total_collectors', (SELECT count(*) FROM public.profiles WHERE role = 'collector'),
    'total_requests', (SELECT count(*) FROM public.waste_collection_requests),
    'pending', (SELECT count(*) FROM public.waste_collection_requests WHERE status = 'pending'),
    'active', (SELECT count(*) FROM public.waste_collection_requests WHERE status IN ('approved','assigned','on_the_way','in_progress','collected')),
    'completed', (SELECT count(*) FROM public.waste_collection_requests WHERE status = 'completed'),
    'reports', (SELECT count(*) FROM public.environmental_reports WHERE status IN ('submitted','under_review')),
    'total_paid', (SELECT COALESCE(sum(amount),0) FROM public.payments WHERE payment_status = 'paid'),
    'outstanding', (SELECT COALESCE(sum(amount),0) FROM public.payments WHERE payment_status IN ('unpaid','pending')),
    'recent_activity', (
      SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) FROM (
        SELECT 'request' as kind, r.id, r.request_reference as reference, r.status::text, p.full_name as actor_name, r.updated_at as created_at
        FROM public.waste_collection_requests r JOIN public.profiles p ON r.user_id = p.id
        UNION ALL
        SELECT 'report' as kind, e.id, e.report_reference as reference, e.status::text, p.full_name as actor_name, e.updated_at as created_at
        FROM public.environmental_reports e JOIN public.profiles p ON e.user_id = p.id
        ORDER BY created_at DESC LIMIT 15
      ) t
    )
  ) INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Collector stats RPC
CREATE OR REPLACE FUNCTION public.collector_stats()
RETURNS JSONB AS $$
DECLARE
  v_uid UUID := auth.uid();
  result JSONB;
BEGIN
  SELECT jsonb_build_object(
    'assigned_today', (SELECT count(*) FROM public.waste_collection_requests WHERE collector_id = v_uid AND preferred_date = CURRENT_DATE AND status IN ('assigned','on_the_way','in_progress')),
    'pending', (SELECT count(*) FROM public.waste_collection_requests WHERE collector_id = v_uid AND status IN ('assigned','on_the_way','in_progress','collected')),
    'completed_today', (SELECT count(*) FROM public.waste_collection_requests WHERE collector_id = v_uid AND status = 'completed' AND completed_at::date = CURRENT_DATE),
    'total_completed', (SELECT count(*) FROM public.waste_collection_requests WHERE collector_id = v_uid AND status = 'completed'),
    'avg_rating', (
      SELECT COALESCE(ROUND(AVG(f.rating)::numeric, 1), 5.0)
      FROM public.feedback f
      JOIN public.waste_collection_requests r ON f.request_id = r.id
      WHERE r.collector_id = v_uid
    )
  ) INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Admin collector performance stats table RPC
CREATE OR REPLACE FUNCTION public.admin_collector_stats()
RETURNS TABLE(
  collector_id UUID,
  full_name TEXT,
  phone TEXT,
  is_active BOOLEAN,
  open_jobs INT,
  completed_total INT,
  completed_month INT,
  avg_rating NUMERIC
) AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;

  RETURN QUERY
  SELECT
    p.id AS collector_id,
    p.full_name,
    p.phone,
    p.is_active,
    COUNT(CASE WHEN r.status IN ('assigned','on_the_way','in_progress','collected') THEN 1 END)::int AS open_jobs,
    COUNT(CASE WHEN r.status = 'completed' THEN 1 END)::int AS completed_total,
    COUNT(CASE WHEN r.status = 'completed' AND r.completed_at >= DATE_TRUNC('month', CURRENT_DATE) THEN 1 END)::int AS completed_month,
    COALESCE(ROUND(AVG(f.rating)::numeric, 1), 5.0) AS avg_rating
  FROM public.profiles p
  LEFT JOIN public.waste_collection_requests r ON p.id = r.collector_id
  LEFT JOIN public.feedback f ON r.id = f.request_id
  WHERE p.role = 'collector'
  GROUP BY p.id, p.full_name, p.phone, p.is_active;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- ---------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waste_collection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.environmental_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recycling_centers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements DROP CONSTRAINT IF EXISTS announcements_audience_check;
ALTER TABLE public.announcements ADD CONSTRAINT announcements_audience_check
  CHECK (audience IN ('all', 'resident', 'collector', 'admin'));

-- PROFILES
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (id = auth.uid() OR public.is_admin());

-- WASTE COLLECTION REQUESTS
DROP POLICY IF EXISTS "Users select visible requests" ON public.waste_collection_requests;
CREATE POLICY "Users select visible requests" ON public.waste_collection_requests FOR SELECT USING (
  user_id = auth.uid() OR collector_id = auth.uid() OR public.is_admin()
);
DROP POLICY IF EXISTS "Residents insert requests" ON public.waste_collection_requests;
CREATE POLICY "Residents insert requests" ON public.waste_collection_requests FOR INSERT WITH CHECK (
  user_id = auth.uid()
);
DROP POLICY IF EXISTS "Admins update requests" ON public.waste_collection_requests;
CREATE POLICY "Admins update requests" ON public.waste_collection_requests FOR UPDATE USING (public.is_admin());

-- STATUS HISTORIES
DROP POLICY IF EXISTS "Users select collection history" ON public.collection_status_history;
CREATE POLICY "Users select collection history" ON public.collection_status_history FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.waste_collection_requests r
    WHERE r.id = collection_status_history.request_id
      AND (r.user_id = auth.uid() OR r.collector_id = auth.uid() OR public.is_admin())
  )
);

DROP POLICY IF EXISTS "Users select report history" ON public.report_status_history;
CREATE POLICY "Users select report history" ON public.report_status_history FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.environmental_reports e
    WHERE e.id = report_status_history.report_id
      AND (e.user_id = auth.uid() OR e.assigned_to = auth.uid() OR public.is_admin())
  )
);

-- ENVIRONMENTAL REPORTS
DROP POLICY IF EXISTS "Users select reports" ON public.environmental_reports;
CREATE POLICY "Users select reports" ON public.environmental_reports FOR SELECT USING (
  user_id = auth.uid() OR assigned_to = auth.uid() OR public.is_admin()
);
DROP POLICY IF EXISTS "Users insert reports" ON public.environmental_reports;
CREATE POLICY "Users insert reports" ON public.environmental_reports FOR INSERT WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Admins update reports" ON public.environmental_reports;
CREATE POLICY "Admins update reports" ON public.environmental_reports FOR UPDATE USING (public.is_admin());

-- RECYCLING CENTERS
DROP POLICY IF EXISTS "Anyone authenticated view centers" ON public.recycling_centers;
CREATE POLICY "Anyone authenticated view centers" ON public.recycling_centers FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admins manage centers" ON public.recycling_centers;
CREATE POLICY "Admins manage centers" ON public.recycling_centers FOR ALL USING (public.is_admin());

-- PAYMENTS
DROP POLICY IF EXISTS "Users select payments" ON public.payments;
CREATE POLICY "Users select payments" ON public.payments FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

-- NOTIFICATIONS
DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications" ON public.notifications FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications" ON public.notifications FOR UPDATE USING (user_id = auth.uid());

-- FEEDBACK
DROP POLICY IF EXISTS "Users read feedback" ON public.feedback;
CREATE POLICY "Users read feedback" ON public.feedback FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "Users insert feedback" ON public.feedback;
CREATE POLICY "Users insert feedback" ON public.feedback FOR INSERT WITH CHECK (user_id = auth.uid());

-- ANNOUNCEMENTS
DROP POLICY IF EXISTS "Anyone view announcements" ON public.announcements;
CREATE POLICY "Anyone view announcements" ON public.announcements FOR SELECT USING (true);

-- ---------------------------------------------------------------------
-- 6. TRIGGERS
-- ---------------------------------------------------------------------

-- Handle new user signup from Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_community public.community;
  v_account_type public.account_type;
BEGIN
  v_community := CASE TRIM(COALESCE(NEW.raw_user_meta_data->>'community', ''))
    WHEN 'Tarkwa' THEN 'Tarkwa'::public.community
    WHEN 'Prestea' THEN 'Prestea'::public.community
    WHEN 'Takoradi' THEN 'Takoradi'::public.community
    WHEN 'Accra' THEN 'Accra'::public.community
    WHEN 'Sekondi' THEN 'Sekondi'::public.community
    WHEN 'Bogoso' THEN 'Bogoso'::public.community
    ELSE 'Tarkwa'::public.community
  END;

  v_account_type := CASE LOWER(TRIM(COALESCE(NEW.raw_user_meta_data->>'account_type', '')))
    WHEN 'business' THEN 'business'::public.account_type
    ELSE 'household'::public.account_type
  END;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    phone,
    address,
    community,
    account_type,
    role
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    TRIM(COALESCE(NEW.raw_user_meta_data->>'full_name', '')),
    TRIM(COALESCE(NEW.raw_user_meta_data->>'phone', '')),
    TRIM(COALESCE(NEW.raw_user_meta_data->>'address', '')),
    v_community,
    v_account_type,
    'resident'::public.user_role
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    phone = EXCLUDED.phone,
    address = EXCLUDED.address,
    community = EXCLUDED.community,
    account_type = EXCLUDED.account_type;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Auto reference for waste requests
CREATE OR REPLACE FUNCTION public.trigger_set_request_reference()
RETURNS TRIGGER AS $$
DECLARE
  v_community public.community;
BEGIN
  SELECT community INTO v_community
  FROM public.profiles
  WHERE id = NEW.user_id;
  IF v_community IS NULL THEN
    RAISE EXCEPTION 'A valid resident profile is required to submit a collection request';
  END IF;
  NEW.community := v_community;
  PERFORM public.assert_collection_slot_available(
    NEW.community, NEW.preferred_date, NEW.preferred_time_slot, NULL
  );
  IF NEW.request_reference IS NULL OR NEW.request_reference = '' THEN
    NEW.request_reference := public.next_reference('WW');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS set_request_reference ON public.waste_collection_requests;
CREATE TRIGGER set_request_reference
  BEFORE INSERT ON public.waste_collection_requests
  FOR EACH ROW EXECUTE FUNCTION public.trigger_set_request_reference();

-- Auto reference for environmental reports
CREATE OR REPLACE FUNCTION public.trigger_set_report_reference()
RETURNS TRIGGER AS $$
DECLARE
  v_community public.community;
BEGIN
  SELECT community INTO v_community
  FROM public.profiles
  WHERE id = NEW.user_id;
  IF v_community IS NULL THEN
    RAISE EXCEPTION 'A valid resident profile is required to submit an environmental report';
  END IF;
  NEW.community := v_community;
  IF NEW.report_reference IS NULL OR NEW.report_reference = '' THEN
    NEW.report_reference := public.next_reference('RPT');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS set_report_reference ON public.environmental_reports;
CREATE TRIGGER set_report_reference
  BEFORE INSERT ON public.environmental_reports
  FOR EACH ROW EXECUTE FUNCTION public.trigger_set_report_reference();

CREATE OR REPLACE FUNCTION public.handle_request_created()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.collection_status_history (request_id, status, note, changed_by)
  VALUES (NEW.id, NEW.status::text, 'Request submitted', NEW.user_id);

  INSERT INTO public.notifications (user_id, title, message, notification_type, related_request_id)
  SELECT p.id, 'Request submitted', 'Your collection request ' || NEW.request_reference || ' was submitted.',
         'request', NEW.id
  FROM public.profiles p
  WHERE p.id = NEW.user_id
    AND COALESCE(p.notification_prefs->>'request', 'true') <> 'false';

  INSERT INTO public.notifications (user_id, title, message, notification_type, related_request_id)
  SELECT p.id, 'New collection request',
         'A new collection request ' || NEW.request_reference || ' needs review.',
         'request', NEW.id
  FROM public.profiles p
  WHERE p.role = 'admin' AND p.is_active = true
    AND COALESCE(p.notification_prefs->>'request', 'true') <> 'false';

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS requests_after_insert ON public.waste_collection_requests;
CREATE TRIGGER requests_after_insert
  AFTER INSERT ON public.waste_collection_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_request_created();

CREATE OR REPLACE FUNCTION public.handle_report_created()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.report_status_history (report_id, status, note, changed_by)
  VALUES (NEW.id, NEW.status, 'Report submitted', NEW.user_id);

  INSERT INTO public.notifications (user_id, title, message, notification_type, related_report_id)
  SELECT p.id, 'Report submitted', 'Your report ' || NEW.report_reference || ' was submitted.',
         'report', NEW.id
  FROM public.profiles p
  WHERE p.id = NEW.user_id
    AND COALESCE(p.notification_prefs->>'report', 'true') <> 'false';

  INSERT INTO public.notifications (user_id, title, message, notification_type, related_report_id)
  SELECT p.id, 'New environmental report',
         'A new environmental report ' || NEW.report_reference || ' needs review.',
         'report', NEW.id
  FROM public.profiles p
  WHERE p.role = 'admin' AND p.is_active = true
    AND COALESCE(p.notification_prefs->>'report', 'true') <> 'false';

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS reports_after_insert ON public.environmental_reports;
CREATE TRIGGER reports_after_insert
  AFTER INSERT ON public.environmental_reports
  FOR EACH ROW EXECUTE FUNCTION public.handle_report_created();

-- Auto-create payment on request approval
CREATE OR REPLACE FUNCTION public.create_payment_on_approval()
RETURNS TRIGGER AS $$
DECLARE
  v_rate NUMERIC(10,2);
BEGIN
  IF NEW.status = 'approved' AND OLD.status = 'pending' THEN
    v_rate := CASE NEW.waste_category
      WHEN 'mixed' THEN 25.00
      WHEN 'e_waste' THEN 30.00
      ELSE 15.00
    END;

    INSERT INTO public.payments (user_id, request_id, amount, payment_status)
    VALUES (NEW.user_id, NEW.id, v_rate * NEW.quantity, 'unpaid')
    ON CONFLICT (request_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_request_approved ON public.waste_collection_requests;
CREATE TRIGGER on_request_approved
  AFTER UPDATE ON public.waste_collection_requests
  FOR EACH ROW EXECUTE FUNCTION public.create_payment_on_approval();

-- ---------------------------------------------------------------------
-- 7. STORAGE BUCKET POLICIES (Run in Supabase SQL Editor)
-- ---------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('request-photos', 'request-photos', false, 5242880, ARRAY['image/jpeg', 'image/png']),
  ('report-photos', 'report-photos', false, 5242880, ARRAY['image/jpeg', 'image/png']),
  ('collection-photos', 'collection-photos', false, 5242880, ARRAY['image/jpeg', 'image/png']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage policies
DROP POLICY IF EXISTS "Authenticated users upload request photos" ON storage.objects;
CREATE POLICY "Authenticated users upload request photos"
ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'request-photos' AND auth.role() = 'authenticated'
);

DROP POLICY IF EXISTS "Authenticated users read request photos" ON storage.objects;
CREATE POLICY "Authenticated users read request photos"
ON storage.objects FOR SELECT USING (
  bucket_id = 'request-photos' AND auth.role() = 'authenticated'
);

DROP POLICY IF EXISTS "Authenticated users upload report photos" ON storage.objects;
CREATE POLICY "Authenticated users upload report photos"
ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'report-photos' AND auth.role() = 'authenticated'
);

DROP POLICY IF EXISTS "Authenticated users read report photos" ON storage.objects;
CREATE POLICY "Authenticated users read report photos"
ON storage.objects FOR SELECT USING (
  bucket_id = 'report-photos' AND auth.role() = 'authenticated'
);

DROP POLICY IF EXISTS "Collectors upload collection photos" ON storage.objects;
CREATE POLICY "Collectors upload collection photos"
ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'collection-photos' AND auth.role() = 'authenticated'
);

DROP POLICY IF EXISTS "Authenticated users read collection photos" ON storage.objects;
CREATE POLICY "Authenticated users read collection photos"
ON storage.objects FOR SELECT USING (
  bucket_id = 'collection-photos' AND auth.role() = 'authenticated'
);

DROP POLICY IF EXISTS "Public read avatars" ON storage.objects;
CREATE POLICY "Public read avatars"
ON storage.objects FOR SELECT USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users upload avatars" ON storage.objects;
CREATE POLICY "Users upload avatars"
ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'avatars' AND auth.role() = 'authenticated'
);

-- =====================================================================
-- END OF SCRIPT
-- =====================================================================
