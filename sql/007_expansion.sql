ALTER TABLE user_preference ADD COLUMN IF NOT EXISTS appearance_mode text NOT NULL DEFAULT 'light';
ALTER TABLE user_preference DROP CONSTRAINT IF EXISTS user_preference_appearance_mode_check;
ALTER TABLE user_preference ADD CONSTRAINT user_preference_appearance_mode_check
  CHECK (appearance_mode IN ('light', 'dark'));

ALTER TABLE organization ADD COLUMN IF NOT EXISTS intake_mailbox text NOT NULL DEFAULT '';
ALTER TABLE organization ADD COLUMN IF NOT EXISTS offline_capture boolean NOT NULL DEFAULT false;
ALTER TABLE organization ADD COLUMN IF NOT EXISTS push_opt_in boolean NOT NULL DEFAULT false;

ALTER TABLE lead ADD COLUMN IF NOT EXISTS first_touch_source text;
UPDATE lead SET first_touch_source = source WHERE first_touch_source IS NULL OR first_touch_source = '';
ALTER TABLE lead ALTER COLUMN first_touch_source SET DEFAULT '';
ALTER TABLE lead ALTER COLUMN first_touch_source SET NOT NULL;

ALTER TABLE lead ADD COLUMN IF NOT EXISTS score_service integer;
ALTER TABLE lead ADD COLUMN IF NOT EXISTS score_budget integer;
ALTER TABLE lead ADD COLUMN IF NOT EXISTS score_need integer;
ALTER TABLE lead ADD COLUMN IF NOT EXISTS score_authority integer;
ALTER TABLE lead ADD COLUMN IF NOT EXISTS score_urgency integer;
ALTER TABLE lead ADD COLUMN IF NOT EXISTS score_engagement integer;

CREATE TABLE IF NOT EXISTS campaign (
  id text PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  name text NOT NULL,
  source text NOT NULL,
  cost_minor integer
);
CREATE TABLE IF NOT EXISTS consent_record (
  id text PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  contact_key text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('inquiry', 'marketing')),
  granted boolean NOT NULL,
  at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS suppression_entry (
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  contact_key text NOT NULL,
  reason text NOT NULL,
  PRIMARY KEY (organization_id, contact_key)
);
CREATE TABLE IF NOT EXISTS import_batch (
  id text PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  accepted integer NOT NULL,
  rejected integer NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS webhook_endpoint (
  id text PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  secret text NOT NULL
);
CREATE TABLE IF NOT EXISTS webhook_event (
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  event_id text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, event_id)
);
CREATE TABLE IF NOT EXISTS scan_record (
  id text PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  url text NOT NULL,
  status text NOT NULL CHECK (status IN ('recorded', 'blocked')),
  note text NOT NULL DEFAULT '',
  at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS estimate_sheet (
  id text PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  lead_id text NOT NULL,
  labor_minor integer NOT NULL,
  materials_minor integer NOT NULL,
  note text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS discovery_event (
  id text PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  external_project_id text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('requested', 'submitted', 'updated', 'scope_signed')),
  summary text NOT NULL,
  at timestamptz NOT NULL
);

ALTER TABLE campaign ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign FORCE ROW LEVEL SECURITY;
ALTER TABLE consent_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_record FORCE ROW LEVEL SECURITY;
ALTER TABLE suppression_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppression_entry FORCE ROW LEVEL SECURITY;
ALTER TABLE import_batch ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_batch FORCE ROW LEVEL SECURITY;
ALTER TABLE webhook_endpoint ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_endpoint FORCE ROW LEVEL SECURITY;
ALTER TABLE webhook_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_event FORCE ROW LEVEL SECURITY;
ALTER TABLE scan_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_record FORCE ROW LEVEL SECURITY;
ALTER TABLE estimate_sheet ENABLE ROW LEVEL SECURITY;
ALTER TABLE estimate_sheet FORCE ROW LEVEL SECURITY;
ALTER TABLE discovery_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE discovery_event FORCE ROW LEVEL SECURITY;

REVOKE ALL ON campaign, consent_record, suppression_entry, import_batch, webhook_endpoint, webhook_event, scan_record, estimate_sheet, discovery_event FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON campaign, consent_record, suppression_entry, import_batch, webhook_endpoint, webhook_event, scan_record, estimate_sheet, discovery_event TO activlead_app;

DROP POLICY IF EXISTS campaign_all ON campaign;
CREATE POLICY campaign_all ON campaign FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());
DROP POLICY IF EXISTS consent_all ON consent_record;
CREATE POLICY consent_all ON consent_record FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());
DROP POLICY IF EXISTS suppression_all ON suppression_entry;
CREATE POLICY suppression_all ON suppression_entry FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());
DROP POLICY IF EXISTS import_all ON import_batch;
CREATE POLICY import_all ON import_batch FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());
DROP POLICY IF EXISTS webhook_endpoint_all ON webhook_endpoint;
CREATE POLICY webhook_endpoint_all ON webhook_endpoint FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());
DROP POLICY IF EXISTS webhook_event_all ON webhook_event;
CREATE POLICY webhook_event_all ON webhook_event FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());
DROP POLICY IF EXISTS scan_all ON scan_record;
CREATE POLICY scan_all ON scan_record FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());
DROP POLICY IF EXISTS estimate_all ON estimate_sheet;
CREATE POLICY estimate_all ON estimate_sheet FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());
DROP POLICY IF EXISTS discovery_all ON discovery_event;
CREATE POLICY discovery_all ON discovery_event FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());

CREATE TABLE IF NOT EXISTS private.signup_policy (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  mode text NOT NULL DEFAULT 'pilot' CHECK (mode IN ('pilot', 'open'))
);
INSERT INTO private.signup_policy (singleton, mode)
VALUES (true, 'pilot')
ON CONFLICT (singleton) DO NOTHING;
REVOKE ALL ON TABLE private.signup_policy FROM PUBLIC;
REVOKE ALL ON TABLE private.signup_policy FROM activlead_app;

CREATE OR REPLACE FUNCTION private.signup(
  p_email text,
  p_password_hash text,
  p_name text,
  p_business text
) RETURNS TABLE (user_id uuid, organization_id uuid, token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  uid uuid := gen_random_uuid();
  oid uuid := gen_random_uuid();
  raw text := encode(gen_random_bytes(32), 'hex');
  public_form text := 'frm_' || encode(gen_random_bytes(9), 'hex');
  signup_mode text;
BEGIN
  IF char_length(trim(p_name)) < 2 OR char_length(trim(p_name)) > 80
     OR char_length(trim(p_business)) < 2 OR char_length(trim(p_business)) > 80
     OR char_length(trim(p_email)) < 3 OR char_length(trim(p_email)) > 200 THEN
    RAISE EXCEPTION 'invalid' USING ERRCODE = 'check_violation';
  END IF;
  SELECT mode INTO signup_mode FROM private.signup_policy WHERE singleton;
  IF signup_mode IS DISTINCT FROM 'open' AND NOT EXISTS (
    SELECT 1 FROM private.pilot_allow WHERE email = lower(trim(p_email))
  ) THEN
    RAISE EXCEPTION 'pilot_closed' USING ERRCODE = '42501';
  END IF;
  INSERT INTO app_user (id, email, password_hash) VALUES (uid, lower(trim(p_email)), p_password_hash);
  INSERT INTO organization (id, name) VALUES (oid, trim(p_business));
  INSERT INTO entitlement (organization_id) VALUES (oid);
  INSERT INTO membership (id, organization_id, user_id, role, display_name, state)
  VALUES (gen_random_uuid(), oid, uid, 'owner', trim(p_name), 'active');
  INSERT INTO user_preference (organization_id, user_id) VALUES (oid, uid);
  INSERT INTO form_source (id, organization_id, public_id, enabled)
  VALUES (gen_random_uuid(), oid, public_form, false);
  INSERT INTO email_token (user_id, token_hash, purpose, expires_at)
  VALUES (uid, encode(digest(raw, 'sha256'), 'hex'), 'verify', now() + interval '24 hours');
  RETURN QUERY SELECT uid, oid, raw;
END;
$$;

CREATE OR REPLACE FUNCTION private.webhook_secret(p_id text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$
  SELECT secret FROM webhook_endpoint WHERE id = p_id
$$;

REVOKE ALL ON FUNCTION private.webhook_secret(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.webhook_secret(text) TO activlead_app;

CREATE OR REPLACE FUNCTION private.accept_webhook_event(p_id text, p_event_id text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  org uuid;
BEGIN
  SELECT organization_id INTO org FROM webhook_endpoint WHERE id = p_id;
  IF org IS NULL THEN
    RETURN NULL;
  END IF;
  INSERT INTO webhook_event (organization_id, event_id)
  VALUES (org, p_event_id)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  RETURN p_event_id;
END;
$$;

REVOKE ALL ON FUNCTION private.accept_webhook_event(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.accept_webhook_event(text, text) TO activlead_app;
