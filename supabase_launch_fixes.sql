-- WasteWise launch fixes
-- Run last, after supabase_setup.sql, supabase_production_hardening.sql and
-- supabase_phone_login_hardening.sql. Safe to run more than once.
-- Re-run this file whenever one of the earlier files is run again, because
-- they contain older versions of some functions below.

-- ---------------------------------------------------------------------
-- 1. Account status helpers
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_active = true
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active = true
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp;

-- Requests that come through the public API, as opposed to the SQL Editor,
-- Supabase Auth or the service role.
CREATE OR REPLACE FUNCTION public.is_client_request()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(auth.role(), '') IN ('anon', 'authenticated');
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- ---------------------------------------------------------------------
-- 2. Reference counters are internal
-- ---------------------------------------------------------------------
ALTER TABLE public.reference_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.reference_counters FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.next_reference(TEXT) FROM PUBLIC, anon, authenticated;

-- Move each counter past the highest reference in use, in case it was reset.
INSERT INTO public.reference_counters (kind, year, last_value)
SELECT split_part(ref, '-', 1), split_part(ref, '-', 2)::INT, max(split_part(ref, '-', 3)::INT)
FROM (
  SELECT request_reference AS ref FROM public.waste_collection_requests
  UNION ALL
  SELECT report_reference FROM public.environmental_reports
) used
WHERE ref ~ '^(WW|RPT)-[0-9]{4}-[0-9]{1,9}$'
GROUP BY 1, 2
ON CONFLICT (kind, year) DO UPDATE
  SET last_value = GREATEST(reference_counters.last_value, EXCLUDED.last_value);

-- ---------------------------------------------------------------------
-- 3. Profiles
-- ---------------------------------------------------------------------
-- The SQL Editor has no signed-in user, so it may set the first admin.
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF public.is_client_request() AND NOT public.is_admin() AND (
    NEW.role IS DISTINCT FROM OLD.role
    OR NEW.is_active IS DISTINCT FROM OLD.is_active
    OR NEW.email IS DISTINCT FROM OLD.email
  ) THEN
    RAISE EXCEPTION 'Protected profile fields can only be changed by an administrator';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Store Ghana numbers as +233XXXXXXXXX. Keep in step with normalizePhone() in
-- the app and in the phone-password-sign-in Edge Function.
CREATE OR REPLACE FUNCTION public.normalize_phone(p_phone TEXT)
RETURNS TEXT AS $$
  SELECT CASE
    WHEN p ~ '^0[0-9]{9}$' THEN '+233' || substr(p, 2)
    WHEN p ~ '^233[0-9]{9}$' THEN '+' || p
    ELSE p
  END
  FROM (SELECT regexp_replace(COALESCE(p_phone, ''), '[\s()-]', '', 'g') AS p) cleaned;
$$ LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.normalize_profile_phone()
RETURNS TRIGGER AS $$
BEGIN
  NEW.phone := public.normalize_phone(NEW.phone);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS profiles_normalize_phone ON public.profiles;
CREATE TRIGGER profiles_normalize_phone
  BEFORE INSERT OR UPDATE OF phone ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.normalize_profile_phone();

UPDATE public.profiles SET phone = phone WHERE phone <> public.normalize_phone(phone);

CREATE OR REPLACE FUNCTION public.admin_set_active(p_user_id UUID, p_active BOOLEAN)
RETURNS VOID AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;
  IF p_user_id = auth.uid() AND NOT p_active THEN
    RAISE EXCEPTION 'You cannot suspend your own account';
  END IF;
  UPDATE public.profiles SET is_active = p_active, updated_at = now() WHERE id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found'; END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- ---------------------------------------------------------------------
-- 4. New requests and reports always start clean
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trigger_set_request_reference()
RETURNS TRIGGER AS $$
DECLARE
  v_community public.community;
BEGIN
  SELECT community INTO v_community FROM public.profiles WHERE id = NEW.user_id;
  IF v_community IS NULL THEN RAISE EXCEPTION 'A valid resident profile is required'; END IF;
  NEW.community := v_community;

  IF public.is_client_request() THEN
    NEW.request_reference := NULL;
    NEW.status := 'pending';
    NEW.collector_id := NULL;
    NEW.accepted_at := NULL;
    NEW.completed_at := NULL;
    NEW.estimated_time := NULL;
    NEW.collection_photo_path := NULL;
    NEW.rejection_reason := NULL;
    NEW.cancellation_reason := NULL;
    NEW.created_at := now();
    NEW.updated_at := now();
    IF NEW.photo_path IS NOT NULL AND split_part(NEW.photo_path, '/', 1) <> NEW.user_id::text THEN
      RAISE EXCEPTION 'The photo must be one you uploaded';
    END IF;
  END IF;

  PERFORM public.assert_collection_slot_available(
    NEW.community, NEW.preferred_date, NEW.preferred_time_slot, NULL
  );
  IF NEW.request_reference IS NULL OR NEW.request_reference = '' THEN
    NEW.request_reference := public.next_reference('WW');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.trigger_set_report_reference()
RETURNS TRIGGER AS $$
DECLARE
  v_community public.community;
BEGIN
  SELECT community INTO v_community FROM public.profiles WHERE id = NEW.user_id;
  IF v_community IS NULL THEN RAISE EXCEPTION 'A valid resident profile is required'; END IF;
  NEW.community := v_community;

  IF public.is_client_request() THEN
    NEW.report_reference := NULL;
    NEW.status := 'submitted';
    NEW.assigned_to := NULL;
    NEW.resolution_notes := NULL;
    NEW.resolved_at := NULL;
    NEW.created_at := now();
    NEW.updated_at := now();
    IF NEW.photo_path IS NOT NULL AND split_part(NEW.photo_path, '/', 1) <> NEW.user_id::text THEN
      RAISE EXCEPTION 'The photo must be one you uploaded';
    END IF;
  END IF;

  IF NEW.report_reference IS NULL OR NEW.report_reference = '' THEN
    NEW.report_reference := public.next_reference('RPT');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- ---------------------------------------------------------------------
-- 5. Suspended accounts lose access
-- ---------------------------------------------------------------------
-- Restrictive policies are combined with AND, so they narrow every other policy.
-- A suspended user can still read their own profile, which the app needs in
-- order to show the "Account Suspended" screen.
DO $$
DECLARE
  v_table TEXT;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'waste_collection_requests', 'collection_status_history', 'environmental_reports',
    'report_status_history', 'payments', 'notifications', 'feedback', 'announcements'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Active accounts only" ON public.%I', v_table);
    EXECUTE format(
      'CREATE POLICY "Active accounts only" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated
         USING ((SELECT public.is_active_user())) WITH CHECK ((SELECT public.is_active_user()))',
      v_table
    );
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Active accounts only" ON public.profiles;
CREATE POLICY "Active accounts only" ON public.profiles
  AS RESTRICTIVE FOR UPDATE TO authenticated USING ((SELECT public.is_active_user()));

DROP POLICY IF EXISTS "WasteWise active accounts only" ON storage.objects;
CREATE POLICY "WasteWise active accounts only" ON storage.objects
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (
    bucket_id NOT IN ('request-photos', 'report-photos', 'collection-photos', 'avatars')
    OR (SELECT public.is_active_user())
  )
  WITH CHECK (
    bucket_id NOT IN ('request-photos', 'report-photos', 'collection-photos', 'avatars')
    OR (SELECT public.is_active_user())
  );

-- The RPCs bypass row level security, so the same rule is enforced on writes.
CREATE OR REPLACE FUNCTION public.require_active_account()
RETURNS TRIGGER AS $$
BEGIN
  IF public.is_client_request() AND NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Your account is suspended';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS requests_require_active ON public.waste_collection_requests;
CREATE TRIGGER requests_require_active
  BEFORE UPDATE ON public.waste_collection_requests
  FOR EACH ROW EXECUTE FUNCTION public.require_active_account();
DROP TRIGGER IF EXISTS reports_require_active ON public.environmental_reports;
CREATE TRIGGER reports_require_active
  BEFORE UPDATE ON public.environmental_reports
  FOR EACH ROW EXECUTE FUNCTION public.require_active_account();
DROP TRIGGER IF EXISTS collection_history_require_active ON public.collection_status_history;
CREATE TRIGGER collection_history_require_active
  BEFORE INSERT ON public.collection_status_history
  FOR EACH ROW EXECUTE FUNCTION public.require_active_account();

CREATE OR REPLACE FUNCTION public.get_request_contacts(p_request_ids UUID[])
RETURNS TABLE(request_id UUID, full_name TEXT, phone TEXT, avatar_url TEXT) AS $$
  SELECT r.id,
         CASE WHEN r.user_id = auth.uid() THEN collector.full_name ELSE customer.full_name END,
         CASE WHEN r.user_id = auth.uid() THEN collector.phone ELSE customer.phone END,
         CASE WHEN r.user_id = auth.uid() THEN collector.avatar_url ELSE customer.avatar_url END
  FROM public.waste_collection_requests r
  LEFT JOIN public.profiles customer ON customer.id = r.user_id
  LEFT JOIN public.profiles collector ON collector.id = r.collector_id
  WHERE public.is_active_user()
    AND r.id = ANY(COALESCE(p_request_ids, '{}'::UUID[]))
    AND (r.user_id = auth.uid() OR r.collector_id = auth.uid());
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp;

-- ---------------------------------------------------------------------
-- 6. Narrower policies
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Users insert feedback" ON public.feedback;
CREATE POLICY "Users insert feedback" ON public.feedback FOR INSERT WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.waste_collection_requests r
    WHERE r.id = feedback.request_id AND r.user_id = auth.uid() AND r.status = 'completed'
  )
);

DROP POLICY IF EXISTS "Anyone view announcements" ON public.announcements;
DROP POLICY IF EXISTS "Admins view announcements" ON public.announcements;
CREATE POLICY "Admins view announcements" ON public.announcements FOR SELECT USING (public.is_admin());

REVOKE UPDATE ON TABLE public.notifications FROM anon, authenticated;
GRANT UPDATE (is_read) ON TABLE public.notifications TO authenticated;

-- ---------------------------------------------------------------------
-- 7. Collector assignment
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_assign_collector(p_request_id UUID, p_collector_id UUID)
RETURNS VOID AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_collector_id AND role = 'collector' AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Target profile is not an active collector';
  END IF;

  UPDATE public.waste_collection_requests
  SET collector_id = p_collector_id, status = 'assigned', accepted_at = NULL, updated_at = now()
  WHERE id = p_request_id AND status IN ('approved', 'assigned');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only approved or assigned requests can be given to a collector';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- The status trigger already covers approved -> assigned. This covers swapping
-- one collector for another, where the status does not change.
CREATE OR REPLACE FUNCTION public.handle_collector_reassigned()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.collection_status_history (request_id, status, note, changed_by)
  VALUES (NEW.id, NEW.status::text, 'Collector changed', auth.uid());
  INSERT INTO public.notifications (user_id, title, message, notification_type, related_request_id)
  SELECT p.id, 'New job assigned', 'Request ' || NEW.request_reference || ' was assigned to you.',
         'request', NEW.id
  FROM public.profiles p
  WHERE p.id = NEW.collector_id
    AND COALESCE(p.notification_prefs->>'request', 'true') <> 'false';
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS requests_collector_reassigned ON public.waste_collection_requests;
CREATE TRIGGER requests_collector_reassigned
  AFTER UPDATE OF collector_id ON public.waste_collection_requests
  FOR EACH ROW
  WHEN (NEW.collector_id IS NOT NULL
        AND OLD.collector_id IS DISTINCT FROM NEW.collector_id
        AND OLD.status = NEW.status)
  EXECUTE FUNCTION public.handle_collector_reassigned();

CREATE OR REPLACE FUNCTION public.check_collection_photo_owner()
RETURNS TRIGGER AS $$
BEGIN
  IF public.is_client_request() AND NOT public.is_admin()
    AND split_part(NEW.collection_photo_path, '/', 1) <> auth.uid()::text THEN
    RAISE EXCEPTION 'The proof photo must be one you uploaded';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS requests_check_collection_photo ON public.waste_collection_requests;
CREATE TRIGGER requests_check_collection_photo
  BEFORE UPDATE OF collection_photo_path ON public.waste_collection_requests
  FOR EACH ROW
  WHEN (NEW.collection_photo_path IS NOT NULL)
  EXECUTE FUNCTION public.check_collection_photo_owner();

-- ---------------------------------------------------------------------
-- 8. Reports assigned to collectors
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_report_assigned()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, message, notification_type, related_report_id)
  SELECT p.id, 'Environmental report assigned',
         'Report ' || NEW.report_reference || ' was assigned to you.', 'report', NEW.id
  FROM public.profiles p
  WHERE p.id = NEW.assigned_to
    AND COALESCE(p.notification_prefs->>'report', 'true') <> 'false';
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS reports_assigned ON public.environmental_reports;
CREATE TRIGGER reports_assigned
  AFTER UPDATE OF assigned_to ON public.environmental_reports
  FOR EACH ROW
  WHEN (NEW.assigned_to IS NOT NULL AND OLD.assigned_to IS DISTINCT FROM NEW.assigned_to)
  EXECUTE FUNCTION public.handle_report_assigned();

CREATE OR REPLACE FUNCTION public.collector_update_report(
  p_report_id UUID,
  p_status public.report_status,
  p_notes TEXT DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
  v_report public.environmental_reports%ROWTYPE;
  v_notes TEXT := NULLIF(btrim(COALESCE(p_notes, '')), '');
BEGIN
  SELECT * INTO v_report FROM public.environmental_reports
  WHERE id = p_report_id AND assigned_to = auth.uid()
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'This report is not assigned to you'; END IF;

  IF p_status = 'in_progress' AND v_report.status = 'assigned' THEN
    UPDATE public.environmental_reports
    SET status = 'in_progress', resolution_notes = v_notes, updated_at = now()
    WHERE id = p_report_id;
  ELSIF p_status = 'resolved' AND v_report.status = 'in_progress' THEN
    IF v_notes IS NULL THEN RAISE EXCEPTION 'Describe how the problem was resolved'; END IF;
    UPDATE public.environmental_reports
    SET status = 'resolved', resolution_notes = v_notes, resolved_at = now(), updated_at = now()
    WHERE id = p_report_id;

    INSERT INTO public.notifications (user_id, title, message, notification_type, related_report_id)
    SELECT p.id, 'Report resolved by collector',
           'Report ' || v_report.report_reference || ' was marked resolved.', 'report', v_report.id
    FROM public.profiles p
    WHERE p.role = 'admin' AND p.is_active = true
      AND COALESCE(p.notification_prefs->>'report', 'true') <> 'false';
  ELSE
    RAISE EXCEPTION 'Invalid or out-of-order report status';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.collector_update_report(UUID, public.report_status, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.collector_update_report(UUID, public.report_status, TEXT) TO authenticated;

-- ---------------------------------------------------------------------
-- 9. Payments
-- ---------------------------------------------------------------------
-- A cancelled or rejected pickup is not owed. Paid records are kept so that an
-- admin can refund them.
CREATE OR REPLACE FUNCTION public.remove_unpaid_charge()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM public.payments
  WHERE request_id = NEW.id AND payment_status IN ('unpaid', 'pending', 'failed');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS requests_remove_unpaid_charge ON public.waste_collection_requests;
CREATE TRIGGER requests_remove_unpaid_charge
  AFTER UPDATE OF status ON public.waste_collection_requests
  FOR EACH ROW
  WHEN (NEW.status IN ('cancelled', 'rejected') AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.remove_unpaid_charge();

DELETE FROM public.payments p
USING public.waste_collection_requests r
WHERE r.id = p.request_id
  AND r.status IN ('cancelled', 'rejected')
  AND p.payment_status IN ('unpaid', 'pending', 'failed');

CREATE OR REPLACE FUNCTION public.notify_payment()
RETURNS TRIGGER AS $$
DECLARE
  v_reference TEXT;
BEGIN
  SELECT request_reference INTO v_reference
  FROM public.waste_collection_requests WHERE id = NEW.request_id;

  INSERT INTO public.notifications (user_id, title, message, notification_type, related_request_id)
  SELECT p.id,
         CASE WHEN NEW.payment_status = 'paid' THEN 'Payment confirmed' ELSE 'Payment due' END,
         'GHS ' || NEW.amount::text
           || CASE WHEN NEW.payment_status = 'paid' THEN ' received for request ' ELSE ' is due for request ' END
           || v_reference || '.',
         'payment', NEW.request_id
  FROM public.profiles p
  WHERE p.id = NEW.user_id
    AND COALESCE(p.notification_prefs->>'payment', 'true') <> 'false';
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS payments_notify_due ON public.payments;
CREATE TRIGGER payments_notify_due
  AFTER INSERT ON public.payments
  FOR EACH ROW WHEN (NEW.payment_status = 'unpaid')
  EXECUTE FUNCTION public.notify_payment();
DROP TRIGGER IF EXISTS payments_notify_paid ON public.payments;
CREATE TRIGGER payments_notify_paid
  AFTER UPDATE OF payment_status ON public.payments
  FOR EACH ROW WHEN (NEW.payment_status = 'paid' AND OLD.payment_status IS DISTINCT FROM NEW.payment_status)
  EXECUTE FUNCTION public.notify_payment();

-- ---------------------------------------------------------------------
-- 10. Collector dashboard numbers
-- ---------------------------------------------------------------------
-- assigned_today counts today's open jobs plus everything finished today, so
-- "completed_today of assigned_today" always adds up.
CREATE OR REPLACE FUNCTION public.collector_stats()
RETURNS JSONB AS $$
  SELECT jsonb_build_object(
    'assigned_today', count(*) FILTER (
      WHERE (r.preferred_date = CURRENT_DATE AND r.status IN ('assigned', 'on_the_way', 'in_progress', 'collected'))
         OR (r.status = 'completed' AND r.completed_at::date = CURRENT_DATE)
    ),
    'pending', count(*) FILTER (WHERE r.status IN ('assigned', 'on_the_way', 'in_progress', 'collected')),
    'completed_today', count(*) FILTER (WHERE r.status = 'completed' AND r.completed_at::date = CURRENT_DATE),
    'total_completed', count(*) FILTER (WHERE r.status = 'completed'),
    'avg_rating', COALESCE(ROUND(AVG(f.rating)::numeric, 1), 5.0)
  )
  FROM public.waste_collection_requests r
  LEFT JOIN public.feedback f ON f.request_id = r.id
  WHERE r.collector_id = auth.uid() AND public.is_active_user();
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public, pg_temp;
