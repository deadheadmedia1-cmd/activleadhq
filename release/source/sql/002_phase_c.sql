ALTER TABLE organization ADD COLUMN IF NOT EXISTS ai_opt_in boolean NOT NULL DEFAULT false;

ALTER TABLE app_user ADD COLUMN IF NOT EXISTS platform_role text;
ALTER TABLE app_user DROP CONSTRAINT IF EXISTS app_user_platform_role_check;
ALTER TABLE app_user ADD CONSTRAINT app_user_platform_role_check
  CHECK (platform_role IS NULL OR platform_role = 'founder');

ALTER TABLE user_preference ADD COLUMN IF NOT EXISTS ai_tone text NOT NULL DEFAULT 'professional';
ALTER TABLE user_preference ADD COLUMN IF NOT EXISTS ai_length text NOT NULL DEFAULT 'concise';
ALTER TABLE user_preference DROP CONSTRAINT IF EXISTS user_preference_ai_tone_check;
ALTER TABLE user_preference DROP CONSTRAINT IF EXISTS user_preference_ai_length_check;
ALTER TABLE user_preference ADD CONSTRAINT user_preference_ai_tone_check
  CHECK (ai_tone IN ('professional', 'friendly', 'direct'));
ALTER TABLE user_preference ADD CONSTRAINT user_preference_ai_length_check
  CHECK (ai_length IN ('concise', 'detailed'));

ALTER TABLE entitlement ADD COLUMN IF NOT EXISTS provider_customer_id text;
ALTER TABLE entitlement ADD COLUMN IF NOT EXISTS provider_subscription_id text;
ALTER TABLE entitlement ADD COLUMN IF NOT EXISTS period_end timestamptz;
ALTER TABLE entitlement DROP CONSTRAINT IF EXISTS entitlement_status_check;
ALTER TABLE entitlement ADD CONSTRAINT entitlement_status_check
  CHECK (status IN ('local', 'incomplete', 'trialing', 'active', 'past_due', 'canceled', 'unpaid'));

CREATE TABLE IF NOT EXISTS billing_event (
  provider_event_id text PRIMARY KEY CHECK (char_length(provider_event_id) BETWEEN 3 AND 120),
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  event_type text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('template', 'provider', 'denied', 'fallback')),
  policy text NOT NULL CHECK (policy IN ('pass', 'block', 'quota', 'opt-out')),
  at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE billing_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_event FORCE ROW LEVEL SECURITY;
ALTER TABLE ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage FORCE ROW LEVEL SECURITY;
REVOKE ALL ON billing_event, ai_usage FROM PUBLIC;
REVOKE ALL ON billing_event, ai_usage FROM activlead_app;

CREATE OR REPLACE FUNCTION private.session_founder() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM app_user
    WHERE id = private.current_user_id() AND platform_role = 'founder'
  )
$$;

CREATE OR REPLACE FUNCTION private.set_ai_opt_in(p_enabled boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
BEGIN
  IF private.current_role() IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  UPDATE organization SET ai_opt_in = p_enabled WHERE id = private.current_org();
  INSERT INTO audit_event (organization_id, actor_user_id, action)
  VALUES (private.current_org(), private.current_user_id(), CASE WHEN p_enabled THEN 'ai_opt_in' ELSE 'ai_opt_out' END);
END;
$$;

CREATE OR REPLACE FUNCTION private.draft_gate() RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  opted boolean;
  used bigint;
BEGIN
  PERFORM 1 FROM organization WHERE id = private.current_org() FOR UPDATE;
  SELECT ai_opt_in INTO opted FROM organization WHERE id = private.current_org();
  IF NOT coalesce(opted, false) THEN
    RETURN 'opt-out';
  END IF;
  SELECT count(*) INTO used FROM ai_usage
  WHERE organization_id = private.current_org()
    AND outcome <> 'denied'
    AND at > now() - interval '1 day';
  IF used >= 30 THEN
    RETURN 'quota';
  END IF;
  RETURN 'ok';
END;
$$;

CREATE OR REPLACE FUNCTION private.record_draft(p_outcome text, p_policy text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
BEGIN
  IF p_outcome NOT IN ('template', 'provider', 'denied', 'fallback')
     OR p_policy NOT IN ('pass', 'block', 'quota', 'opt-out') THEN
    RAISE EXCEPTION 'invalid' USING ERRCODE = '22023';
  END IF;
  INSERT INTO ai_usage (organization_id, actor_user_id, outcome, policy)
  VALUES (private.current_org(), private.current_user_id(), p_outcome, p_policy);
  INSERT INTO audit_event (organization_id, actor_user_id, action)
  VALUES (private.current_org(), private.current_user_id(), 'ai_draft_requested');
END;
$$;

CREATE OR REPLACE FUNCTION private.apply_billing_event(
  p_event_id text,
  p_type text,
  p_org uuid,
  p_customer text,
  p_subscription text,
  p_status text,
  p_period_end timestamptz
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  org uuid := p_org;
  inserted uuid;
BEGIN
  IF p_status IS NOT NULL AND p_status NOT IN ('incomplete', 'trialing', 'active', 'past_due', 'canceled', 'unpaid') THEN
    RAISE EXCEPTION 'invalid_status' USING ERRCODE = '22023';
  END IF;
  IF org IS NULL AND p_subscription IS NOT NULL THEN
    SELECT organization_id INTO org FROM entitlement WHERE provider_subscription_id = p_subscription;
  END IF;
  IF org IS NULL THEN
    RAISE EXCEPTION 'unmatched' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO billing_event (provider_event_id, organization_id, event_type)
  VALUES (p_event_id, org, p_type)
  ON CONFLICT (provider_event_id) DO NOTHING
  RETURNING organization_id INTO inserted;
  IF NOT FOUND THEN
    RETURN 'duplicate';
  END IF;
  UPDATE entitlement
     SET status = CASE
           WHEN p_type = 'checkout.session.completed' AND status IN ('trialing', 'active', 'past_due', 'canceled', 'unpaid') THEN status
           WHEN p_type = 'checkout.session.completed' THEN 'incomplete'
           ELSE coalesce(p_status, status)
         END,
         provider_customer_id = coalesce(p_customer, provider_customer_id),
         provider_subscription_id = coalesce(p_subscription, provider_subscription_id),
         period_end = coalesce(p_period_end, period_end)
   WHERE organization_id = org;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'unmatched' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO audit_event (organization_id, actor_user_id, action, target_id)
  VALUES (org, '00000000-0000-0000-0000-000000000000', 'subscription_reconciled', p_event_id);
  RETURN 'applied';
END;
$$;

CREATE OR REPLACE FUNCTION private.founder_overview()
RETURNS TABLE (
  businesses integer,
  onboarding_complete integer,
  core_flow_complete integer,
  ai_requests integer,
  ai_denied integer,
  paying integer,
  past_due integer,
  canceled integer
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
BEGIN
  IF NOT private.session_founder() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  INSERT INTO audit_event (organization_id, actor_user_id, action)
  VALUES (private.current_org(), private.current_user_id(), 'founder_overview');
  RETURN QUERY
  SELECT
    (SELECT count(*) FROM organization)::integer,
    (SELECT count(*) FROM organization o
      WHERE o.profile_saved AND o.hours_saved AND o.form_configured
        AND EXISTS (SELECT 1 FROM lead l WHERE l.organization_id = o.id AND l.created_by_user)
        AND EXISTS (SELECT 1 FROM lead_activity a WHERE a.organization_id = o.id AND a.kind = 'followup' AND a.by_user)
        AND EXISTS (SELECT 1 FROM lead_activity a WHERE a.organization_id = o.id AND a.kind = 'contact' AND a.by_user)
    )::integer,
    (SELECT count(*) FROM organization o
      WHERE EXISTS (SELECT 1 FROM lead l WHERE l.organization_id = o.id AND l.created_by_user)
        AND EXISTS (SELECT 1 FROM lead_activity a WHERE a.organization_id = o.id AND a.kind = 'contact' AND a.by_user)
    )::integer,
    (SELECT count(*) FROM ai_usage)::integer,
    (SELECT count(*) FROM ai_usage WHERE policy = 'block' OR outcome = 'denied')::integer,
    (SELECT count(*) FROM entitlement WHERE status = 'active')::integer,
    (SELECT count(*) FROM entitlement WHERE status = 'past_due')::integer,
    (SELECT count(*) FROM entitlement WHERE status = 'canceled')::integer;
END;
$$;

CREATE OR REPLACE FUNCTION private.founder_accounts()
RETURNS TABLE (
  organization_id uuid,
  business_name text,
  member_count integer,
  onboarding_complete boolean,
  subscription_status text,
  ai_requests integer
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
BEGIN
  IF NOT private.session_founder() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  INSERT INTO audit_event (organization_id, actor_user_id, action, target_id)
  SELECT o.id, private.current_user_id(), 'founder_tenant_read', o.id::text
  FROM organization o;
  RETURN QUERY
  SELECT
    o.id,
    o.name,
    (SELECT count(*) FROM membership m WHERE m.organization_id = o.id AND m.state IN ('active', 'invited'))::integer,
    o.profile_saved AND o.hours_saved AND o.form_configured
      AND EXISTS (SELECT 1 FROM lead l WHERE l.organization_id = o.id AND l.created_by_user)
      AND EXISTS (SELECT 1 FROM lead_activity a WHERE a.organization_id = o.id AND a.kind = 'followup' AND a.by_user)
      AND EXISTS (SELECT 1 FROM lead_activity a WHERE a.organization_id = o.id AND a.kind = 'contact' AND a.by_user),
    e.status,
    (SELECT count(*) FROM ai_usage u WHERE u.organization_id = o.id)::integer
  FROM organization o
  JOIN entitlement e ON e.organization_id = o.id
  ORDER BY o.created_at;
END;
$$;

CREATE OR REPLACE FUNCTION private.delete_current_organization(p_name text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  org uuid := private.current_org();
  actual text;
  users uuid[];
BEGIN
  IF private.current_role() IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT name INTO actual FROM organization WHERE id = org;
  IF actual IS DISTINCT FROM trim(p_name) THEN
    RAISE EXCEPTION 'name_mismatch' USING ERRCODE = '22023';
  END IF;
  SELECT array_agg(user_id) INTO users FROM membership WHERE organization_id = org;
  DELETE FROM form_hit WHERE public_id IN (SELECT public_id FROM form_source WHERE organization_id = org);
  DELETE FROM follow_up WHERE organization_id = org;
  DELETE FROM lead_activity WHERE organization_id = org;
  DELETE FROM notification WHERE organization_id = org;
  DELETE FROM lead WHERE organization_id = org;
  DELETE FROM idempotency WHERE organization_id = org;
  DELETE FROM audit_event WHERE organization_id = org;
  DELETE FROM billing_event WHERE organization_id = org;
  DELETE FROM ai_usage WHERE organization_id = org;
  DELETE FROM form_source WHERE organization_id = org;
  DELETE FROM session WHERE user_id IN (SELECT user_id FROM membership WHERE organization_id = org);
  DELETE FROM email_token WHERE user_id IN (SELECT user_id FROM membership WHERE organization_id = org);
  DELETE FROM mfa_totp WHERE user_id IN (SELECT user_id FROM membership WHERE organization_id = org);
  DELETE FROM user_preference WHERE organization_id = org;
  DELETE FROM entitlement WHERE organization_id = org;
  DELETE FROM membership WHERE organization_id = org;
  DELETE FROM app_user WHERE id = ANY(users);
  DELETE FROM organization WHERE id = org;
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO activlead_app;
