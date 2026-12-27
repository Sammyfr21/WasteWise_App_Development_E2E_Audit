-- WasteWise production hardening migration
-- Run after supabase_setup.sql on a dedicated test or production project.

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
  IF v_count >= 10 THEN RAISE EXCEPTION 'Selected time slot is fully booked'; END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.assert_collection_slot_available(public.community, DATE, public.time_slot, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assert_collection_slot_available(public.community, DATE, public.time_slot, UUID) TO authenticated;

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

ALTER TABLE public.announcements DROP CONSTRAINT IF EXISTS announcements_audience_check;
ALTER TABLE public.announcements ADD CONSTRAINT announcements_audience_check
  CHECK (audience IN ('all', 'resident', 'collector', 'admin'));

CREATE OR REPLACE FUNCTION public.send_announcement(p_title TEXT, p_message TEXT, p_audience TEXT DEFAULT 'all')
RETURNS INT AS $$
DECLARE
  v_count INT := 0;
  v_rec RECORD;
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
    VALUES (v_rec.id, btrim(p_title), btrim(p_message), 'announcement');
    v_count := v_count + 1;
  END LOOP;

  INSERT INTO public.announcements (title, message, audience, recipients_count, created_by)
  VALUES (btrim(p_title), btrim(p_message), p_audience, v_count, auth.uid());
  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Prevent residents and collectors from changing protected profile fields.
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT public.is_admin() AND (
    NEW.role IS DISTINCT FROM OLD.role
    OR NEW.is_active IS DISTINCT FROM OLD.is_active
    OR NEW.email IS DISTINCT FROM OLD.email
  ) THEN
    RAISE EXCEPTION 'Protected profile fields can only be changed by an administrator';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS profiles_protect ON public.profiles;
CREATE TRIGGER profiles_protect
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_fields();

-- Record every collection status change, including direct/admin changes.
CREATE OR REPLACE FUNCTION public.trigger_collection_status_history()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.collection_status_history (request_id, status, note, changed_by)
    VALUES (
      NEW.id,
      NEW.status::text,
      COALESCE(
        NULLIF(NEW.cancellation_reason, ''),
        NULLIF(NEW.rejection_reason, ''),
        'Status changed to ' || NEW.status::text
      ),
      auth.uid()
    );

    INSERT INTO public.notifications (user_id, title, message, notification_type, related_request_id)
    SELECT p.id,
           'Collection request updated',
           'Request ' || NEW.request_reference || ' is now ' || NEW.status::text || '.',
           'request',
           NEW.id
    FROM public.profiles p
    WHERE p.id IN (NEW.user_id, NEW.collector_id)
      AND COALESCE(p.notification_prefs->>'request', 'true') <> 'false';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS collection_status_history_on_change ON public.waste_collection_requests;
CREATE TRIGGER collection_status_history_on_change
  AFTER UPDATE OF status ON public.waste_collection_requests
  FOR EACH ROW EXECUTE FUNCTION public.trigger_collection_status_history();

-- Record and notify report status changes.
CREATE OR REPLACE FUNCTION public.trigger_report_status_history()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.report_status_history (report_id, status, note, changed_by)
    VALUES (NEW.id, NEW.status, NEW.resolution_notes, auth.uid());

    INSERT INTO public.notifications (user_id, title, message, notification_type, related_report_id)
    SELECT NEW.user_id,
           'Report status updated',
           'Your report ' || NEW.report_reference || ' is now ' || NEW.status::text,
           'report',
           NEW.id
    WHERE NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = NEW.user_id
        AND p.notification_prefs->>'report' = 'false'
    );
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS report_status_history_on_change ON public.environmental_reports;
CREATE TRIGGER report_status_history_on_change
  AFTER UPDATE OF status ON public.environmental_reports
  FOR EACH ROW EXECUTE FUNCTION public.trigger_report_status_history();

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

CREATE OR REPLACE FUNCTION public.trigger_set_request_reference()
RETURNS TRIGGER AS $$
DECLARE
  v_community public.community;
BEGIN
  SELECT community INTO v_community FROM public.profiles WHERE id = NEW.user_id;
  IF v_community IS NULL THEN RAISE EXCEPTION 'A valid resident profile is required'; END IF;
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

CREATE OR REPLACE FUNCTION public.trigger_set_report_reference()
RETURNS TRIGGER AS $$
DECLARE
  v_community public.community;
BEGIN
  SELECT community INTO v_community FROM public.profiles WHERE id = NEW.user_id;
  IF v_community IS NULL THEN RAISE EXCEPTION 'A valid resident profile is required'; END IF;
  NEW.community := v_community;
  IF NEW.report_reference IS NULL OR NEW.report_reference = '' THEN
    NEW.report_reference := public.next_reference('RPT');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.cancel_request(p_request_id UUID, p_reason TEXT)
RETURNS VOID AS $$
DECLARE
  v_req public.waste_collection_requests%ROWTYPE;
BEGIN
  SELECT * INTO v_req FROM public.waste_collection_requests WHERE id = p_request_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF NOT (public.is_admin() OR v_req.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized to cancel this request';
  END IF;
  IF v_req.status IN ('completed', 'cancelled', 'rejected') THEN
    RAISE EXCEPTION 'Cannot cancel a finalized request';
  END IF;
  IF NOT public.is_admin() AND v_req.status NOT IN ('pending', 'approved') THEN
    RAISE EXCEPTION 'Only pending or approved requests can be cancelled';
  END IF;

  UPDATE public.waste_collection_requests
  SET status = 'cancelled', cancellation_reason = p_reason, updated_at = now()
  WHERE id = p_request_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.reschedule_request(p_request_id UUID, p_date DATE, p_slot public.time_slot)
RETURNS VOID AS $$
DECLARE
  v_req public.waste_collection_requests%ROWTYPE;
BEGIN
  SELECT * INTO v_req FROM public.waste_collection_requests WHERE id = p_request_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF v_req.status NOT IN ('pending', 'approved', 'assigned') THEN
    RAISE EXCEPTION 'This request can no longer be rescheduled';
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Strict collector transitions. Admins may use the RPC for exceptions.
CREATE OR REPLACE FUNCTION public.collector_update_status(
  p_request_id UUID,
  p_action TEXT,
  p_photo_path TEXT DEFAULT NULL,
  p_note TEXT DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
  v_req public.waste_collection_requests%ROWTYPE;
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;

  SELECT * INTO v_req
  FROM public.waste_collection_requests
  WHERE id = p_request_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;

  IF v_req.collector_id IS DISTINCT FROM v_uid AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the assigned collector can update this job';
  END IF;

  IF p_action = 'accept' AND v_req.status = 'assigned' THEN
    UPDATE public.waste_collection_requests
    SET accepted_at = COALESCE(accepted_at, now()), status = 'assigned', updated_at = now()
    WHERE id = p_request_id;
  ELSIF p_action = 'on_the_way' AND v_req.status = 'assigned' AND v_req.accepted_at IS NOT NULL THEN
    UPDATE public.waste_collection_requests SET status = 'on_the_way', updated_at = now() WHERE id = p_request_id;
  ELSIF p_action = 'start' AND v_req.status = 'on_the_way' THEN
    UPDATE public.waste_collection_requests SET status = 'in_progress', updated_at = now() WHERE id = p_request_id;
  ELSIF p_action = 'collected' AND v_req.status = 'in_progress' THEN
    IF p_photo_path IS NULL OR btrim(p_photo_path) = '' THEN
      RAISE EXCEPTION 'Proof photo required to mark as collected';
    END IF;
    UPDATE public.waste_collection_requests
    SET status = 'collected', collection_photo_path = p_photo_path, updated_at = now()
    WHERE id = p_request_id;
  ELSIF p_action = 'complete' AND v_req.status = 'collected' THEN
    UPDATE public.waste_collection_requests
    SET status = 'completed', completed_at = now(), updated_at = now()
    WHERE id = p_request_id;
  ELSE
    RAISE EXCEPTION 'Invalid or out-of-order status action';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Require assigned-collector ownership for collector notes.
CREATE OR REPLACE FUNCTION public.collector_add_note(
  p_request_id UUID,
  p_note TEXT,
  p_is_problem BOOLEAN DEFAULT false
) RETURNS VOID AS $$
DECLARE
  v_req public.waste_collection_requests%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF btrim(COALESCE(p_note, '')) = '' THEN RAISE EXCEPTION 'Note is required'; END IF;

  SELECT * INTO v_req
  FROM public.waste_collection_requests
  WHERE id = p_request_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF v_req.collector_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the assigned collector can add a note';
  END IF;

  INSERT INTO public.collection_status_history (request_id, status, note, is_problem, changed_by)
  VALUES (p_request_id, v_req.status::text, btrim(p_note), p_is_problem, auth.uid());

  IF p_is_problem THEN
    INSERT INTO public.notifications (user_id, title, message, notification_type, related_request_id)
    SELECT id, 'Collector reported a problem',
           'A problem was reported for request ' || v_req.request_reference,
           'request', v_req.id
    FROM public.profiles
    WHERE role = 'admin' AND is_active = true;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Admin report updates go through one validated RPC.
CREATE OR REPLACE FUNCTION public.admin_update_report(
  p_report_id UUID,
  p_status report_status,
  p_assigned_to UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
  v_report public.environmental_reports%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;
  SELECT * INTO v_report FROM public.environmental_reports WHERE id = p_report_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Report not found'; END IF;

  IF p_status = 'assigned' THEN
    IF p_assigned_to IS NULL THEN RAISE EXCEPTION 'Collector assignment is required'; END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = p_assigned_to AND role = 'collector' AND is_active = true
    ) THEN RAISE EXCEPTION 'Target profile is not an active collector'; END IF;
  END IF;
  IF p_status IN ('resolved', 'rejected') AND btrim(COALESCE(p_notes, '')) = '' THEN
    RAISE EXCEPTION 'Resolution or rejection notes are required';
  END IF;

  UPDATE public.environmental_reports
  SET status = p_status,
      assigned_to = CASE WHEN p_status = 'assigned' THEN p_assigned_to ELSE assigned_to END,
      resolution_notes = p_notes,
      resolved_at = CASE WHEN p_status = 'resolved' THEN now() ELSE resolved_at END,
      updated_at = now()
  WHERE id = p_report_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Secure admin payment actions.
CREATE OR REPLACE FUNCTION public.admin_record_payment(
  p_payment_id UUID,
  p_method payment_method,
  p_reference TEXT DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
  v_ref TEXT;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;
  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;

  IF p_method = 'mobile_money' AND btrim(COALESCE(p_reference, '')) = '' THEN
    RAISE EXCEPTION 'Transaction reference is required for Mobile Money';
  END IF;
  v_ref := NULLIF(btrim(COALESCE(p_reference, '')), '');
  IF v_ref IS NULL THEN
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Admin request rescheduling.
CREATE OR REPLACE FUNCTION public.admin_reschedule_request(
  p_request_id UUID,
  p_date DATE,
  p_slot time_slot
) RETURNS VOID AS $$
DECLARE
  v_req public.waste_collection_requests%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admin authorization required'; END IF;
  SELECT * INTO v_req FROM public.waste_collection_requests WHERE id = p_request_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF v_req.status IN ('completed', 'cancelled', 'rejected', 'collected') THEN
    RAISE EXCEPTION 'Cannot reschedule this request';
  END IF;
  PERFORM public.assert_collection_slot_available(v_req.community, p_date, p_slot, p_request_id);

  UPDATE public.waste_collection_requests
  SET preferred_date = p_date, preferred_time_slot = p_slot, updated_at = now()
  WHERE id = p_request_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Realtime publication.
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.waste_collection_requests;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.environmental_reports;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.payments;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Replace broad Storage policies with owner/relationship-aware policies.
DROP POLICY IF EXISTS "Authenticated users upload request photos" ON storage.objects;
DROP POLICY IF EXISTS "Users upload their own request photos" ON storage.objects;
CREATE POLICY "Users upload their own request photos"
ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'request-photos'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Authenticated users read request photos" ON storage.objects;
DROP POLICY IF EXISTS "Users read visible request photos" ON storage.objects;
CREATE POLICY "Users read visible request photos"
ON storage.objects FOR SELECT USING (
  bucket_id = 'request-photos'
  AND (
    public.is_admin()
    OR (storage.foldername(name))[1] = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.waste_collection_requests r
      WHERE r.photo_path = name
        AND (r.user_id = auth.uid() OR r.collector_id = auth.uid())
    )
  )
);

DROP POLICY IF EXISTS "Authenticated users upload report photos" ON storage.objects;
DROP POLICY IF EXISTS "Users upload their own report photos" ON storage.objects;
CREATE POLICY "Users upload their own report photos"
ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'report-photos'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Authenticated users read report photos" ON storage.objects;
DROP POLICY IF EXISTS "Users read visible report photos" ON storage.objects;
CREATE POLICY "Users read visible report photos"
ON storage.objects FOR SELECT USING (
  bucket_id = 'report-photos'
  AND (
    public.is_admin()
    OR (storage.foldername(name))[1] = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.environmental_reports e
      WHERE e.photo_path = name
        AND (e.user_id = auth.uid() OR e.assigned_to = auth.uid())
    )
  )
);

DROP POLICY IF EXISTS "Collectors upload collection photos" ON storage.objects;
DROP POLICY IF EXISTS "Collectors upload their own collection photos" ON storage.objects;
CREATE POLICY "Collectors upload their own collection photos"
ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'collection-photos'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Authenticated users read collection photos" ON storage.objects;
DROP POLICY IF EXISTS "Users read visible collection photos" ON storage.objects;
CREATE POLICY "Users read visible collection photos"
ON storage.objects FOR SELECT USING (
  bucket_id = 'collection-photos'
  AND (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.waste_collection_requests r
      WHERE r.collection_photo_path = name
        AND (r.user_id = auth.uid() OR r.collector_id = auth.uid())
    )
  )
);

DROP POLICY IF EXISTS "Users upload avatars" ON storage.objects;
DROP POLICY IF EXISTS "Users upload their own avatars" ON storage.objects;
CREATE POLICY "Users upload their own avatars"
ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'avatars'
  AND auth.role() = 'authenticated'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

