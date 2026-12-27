-- WasteWise Mobile Money payments through Paystack
-- Run after supabase_launch_fixes.sql. Safe to run more than once.
-- Only the Edge Functions (service role) can start or settle a payment.

CREATE TABLE IF NOT EXISTS public.payment_attempts (
  reference TEXT PRIMARY KEY,
  -- Cancelling a request deletes its unpaid charge. The attempt is kept, so
  -- money that arrives afterward can still be traced and refunded.
  payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
  request_id UUID REFERENCES public.waste_collection_requests(id) ON DELETE SET NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL,
  authorization_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'paid', 'failed', 'needs_refund')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_attempts_payment
  ON public.payment_attempts (payment_id, created_at DESC);

ALTER TABLE public.payment_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payment_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.payment_attempts TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.payment_attempts TO service_role;

DROP POLICY IF EXISTS "Admins view payment attempts" ON public.payment_attempts;
CREATE POLICY "Admins view payment attempts" ON public.payment_attempts
  FOR SELECT TO authenticated USING (public.is_admin());

-- Apply a result that the Edge Function has confirmed with Paystack. The same
-- result can arrive several times (webhook, retry, and the app checking), so
-- only the first one has an effect.
CREATE OR REPLACE FUNCTION public.settle_online_payment(
  p_reference TEXT,
  p_succeeded BOOLEAN,
  p_amount_minor BIGINT,
  p_currency TEXT
) RETURNS TEXT AS $$
DECLARE
  v_attempt public.payment_attempts%ROWTYPE;
  v_payment public.payments%ROWTYPE;
  v_problem TEXT;
BEGIN
  SELECT * INTO v_attempt FROM public.payment_attempts WHERE reference = p_reference FOR UPDATE;
  IF NOT FOUND THEN RETURN 'unknown'; END IF;
  IF v_attempt.status IN ('paid', 'needs_refund') THEN RETURN v_attempt.status; END IF;

  IF NOT p_succeeded THEN
    UPDATE public.payment_attempts SET status = 'failed', updated_at = now() WHERE reference = p_reference;
    RETURN 'failed';
  END IF;

  SELECT * INTO v_payment FROM public.payments WHERE id = v_attempt.payment_id FOR UPDATE;
  v_problem := CASE
    WHEN v_payment.id IS NULL THEN 'the charge was cancelled'
    WHEN v_payment.payment_status NOT IN ('unpaid', 'pending', 'failed') THEN 'the charge was already paid'
    WHEN p_currency IS DISTINCT FROM v_payment.currency
      OR p_amount_minor IS NULL
      OR p_amount_minor < round(v_payment.amount * 100) THEN 'the amount does not match the charge'
  END;

  IF v_problem IS NOT NULL THEN
    UPDATE public.payment_attempts SET status = 'needs_refund', updated_at = now() WHERE reference = p_reference;
    INSERT INTO public.notifications (user_id, title, message, notification_type, related_request_id)
    SELECT id, 'Online payment needs a refund',
           'Paystack payment ' || p_reference || ' was received but ' || v_problem
             || '. Please refund it in the Paystack dashboard.',
           'payment', v_attempt.request_id
    FROM public.profiles WHERE role = 'admin' AND is_active = true;
    RETURN 'needs_refund';
  END IF;

  UPDATE public.payments
  SET payment_status = 'paid', payment_method = 'mobile_money', transaction_reference = p_reference,
      paid_at = now(), updated_at = now()
  WHERE id = v_payment.id;
  UPDATE public.payment_attempts SET status = 'paid', updated_at = now() WHERE reference = p_reference;
  RETURN 'paid';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.settle_online_payment(TEXT, BOOLEAN, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_online_payment(TEXT, BOOLEAN, BIGINT, TEXT) TO service_role;
