CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO activlead_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA private REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

CREATE TABLE IF NOT EXISTS organization (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  timezone text NOT NULL DEFAULT 'America/New_York' CHECK (timezone = 'America/New_York'),
  hours_start text NOT NULL DEFAULT '09:00',
  hours_end text NOT NULL DEFAULT '17:00',
  response_target_minutes integer NOT NULL DEFAULT 30 CHECK (response_target_minutes BETWEEN 1 AND 1440),
  profile_saved boolean NOT NULL DEFAULT false,
  hours_saved boolean NOT NULL DEFAULT false,
  form_configured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_user (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (char_length(email) BETWEEN 3 AND 200),
  password_hash text NOT NULL,
  email_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS membership (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id),
  user_id uuid NOT NULL UNIQUE REFERENCES app_user (id),
  role text NOT NULL CHECK (role IN ('owner', 'member')),
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 80),
  state text NOT NULL CHECK (state IN ('active', 'invited', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_preference (
  organization_id uuid NOT NULL REFERENCES organization (id),
  user_id uuid NOT NULL REFERENCES app_user (id),
  palette text NOT NULL DEFAULT 'cobalt' CHECK (palette IN ('cobalt', 'teal', 'indigo', 'violet')),
  rail_compact boolean NOT NULL DEFAULT false,
  onboarding_dismissed boolean NOT NULL DEFAULT false,
  PRIMARY KEY (organization_id, user_id)
);

CREATE TABLE IF NOT EXISTS session (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_user (id),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  mfa_passed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_token (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_user (id),
  token_hash text NOT NULL UNIQUE,
  purpose text NOT NULL CHECK (purpose IN ('verify', 'invite')),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);

CREATE TABLE IF NOT EXISTS mfa_totp (
  user_id uuid PRIMARY KEY REFERENCES app_user (id),
  secret text NOT NULL,
  confirmed_at timestamptz
);

CREATE TABLE IF NOT EXISTS entitlement (
  organization_id uuid PRIMARY KEY REFERENCES organization (id),
  seat_cap integer NOT NULL DEFAULT 2 CHECK (seat_cap = 2),
  status text NOT NULL DEFAULT 'local'
);

CREATE TABLE IF NOT EXISTS lead (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id),
  name text NOT NULL,
  service text NOT NULL,
  source text NOT NULL,
  contact text NOT NULL,
  contact_key text NOT NULL,
  owner_membership_id uuid REFERENCES membership (id),
  description text NOT NULL DEFAULT '',
  lifecycle text NOT NULL CHECK (lifecycle IN ('New', 'Contacted', 'Won', 'Lost', 'Closed')),
  due_at timestamptz,
  created_at timestamptz NOT NULL,
  first_attempt_at timestamptz,
  first_success_at timestamptz,
  won_at timestamptz,
  won_amount_minor integer,
  version integer NOT NULL CHECK (version >= 1),
  created_by_user boolean NOT NULL DEFAULT true,
  hours_start_at_receipt text NOT NULL,
  hours_end_at_receipt text NOT NULL
);

CREATE TABLE IF NOT EXISTS lead_activity (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id),
  lead_id uuid NOT NULL REFERENCES lead (id),
  kind text NOT NULL,
  body text NOT NULL,
  notes text,
  at timestamptz NOT NULL,
  by_user boolean NOT NULL,
  operation_id text
);

CREATE TABLE IF NOT EXISTS follow_up (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id),
  lead_id uuid NOT NULL REFERENCES lead (id),
  due_at timestamptz NOT NULL,
  state text NOT NULL CHECK (state IN ('active', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS follow_up_one_active ON follow_up (lead_id) WHERE state = 'active';

CREATE TABLE IF NOT EXISTS form_source (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id),
  public_id text NOT NULL UNIQUE,
  enabled boolean NOT NULL DEFAULT false,
  source_label text NOT NULL DEFAULT 'Website form'
);

CREATE TABLE IF NOT EXISTS idempotency (
  organization_id uuid NOT NULL REFERENCES organization (id),
  operation_id text NOT NULL,
  digest text NOT NULL,
  PRIMARY KEY (organization_id, operation_id)
);

CREATE TABLE IF NOT EXISTS audit_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organization (id),
  actor_user_id uuid NOT NULL,
  action text NOT NULL,
  target_id text,
  request_id text,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organization (id),
  recipient_membership_id uuid,
  lead_id uuid,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);

CREATE TABLE IF NOT EXISTS form_hit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  public_id text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS form_hit_recent ON form_hit (public_id, at);
CREATE INDEX IF NOT EXISTS lead_org_created ON lead (organization_id, created_at);
CREATE INDEX IF NOT EXISTS activity_lead ON lead_activity (lead_id, at);

CREATE TABLE IF NOT EXISTS private.auth_context (
  pid integer PRIMARY KEY,
  user_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  role text NOT NULL,
  membership_id uuid NOT NULL
);

CREATE TABLE IF NOT EXISTS private.login_attempt (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE app_user, session, email_token, mfa_totp, form_hit FROM PUBLIC;
REVOKE ALL ON TABLE app_user, session, email_token, mfa_totp, form_hit FROM activlead_app;
REVOKE ALL ON TABLE private.auth_context, private.login_attempt FROM PUBLIC;
REVOKE ALL ON TABLE private.auth_context, private.login_attempt FROM activlead_app;

GRANT CONNECT ON DATABASE activlead TO activlead_app;
GRANT USAGE ON SCHEMA public TO activlead_app;
REVOKE CREATE ON SCHEMA public FROM activlead_app;

GRANT SELECT, UPDATE ON organization TO activlead_app;
GRANT SELECT ON membership, entitlement, form_source TO activlead_app;
GRANT UPDATE ON form_source TO activlead_app;
GRANT SELECT, UPDATE ON user_preference TO activlead_app;
GRANT SELECT, INSERT, UPDATE ON lead, follow_up TO activlead_app;
GRANT SELECT, INSERT ON lead_activity, idempotency, audit_event, notification TO activlead_app;

ALTER TABLE organization ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization FORCE ROW LEVEL SECURITY;
ALTER TABLE membership ENABLE ROW LEVEL SECURITY;
ALTER TABLE membership FORCE ROW LEVEL SECURITY;
ALTER TABLE user_preference ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preference FORCE ROW LEVEL SECURITY;
ALTER TABLE lead ENABLE ROW LEVEL SECURITY;
ALTER TABLE lead FORCE ROW LEVEL SECURITY;
ALTER TABLE lead_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE lead_activity FORCE ROW LEVEL SECURITY;
ALTER TABLE follow_up ENABLE ROW LEVEL SECURITY;
ALTER TABLE follow_up FORCE ROW LEVEL SECURITY;
ALTER TABLE form_source ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_source FORCE ROW LEVEL SECURITY;
ALTER TABLE idempotency ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_event FORCE ROW LEVEL SECURITY;
ALTER TABLE notification ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification FORCE ROW LEVEL SECURITY;
ALTER TABLE entitlement ENABLE ROW LEVEL SECURITY;
ALTER TABLE entitlement FORCE ROW LEVEL SECURITY;
ALTER TABLE private.auth_context ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.auth_context FORCE ROW LEVEL SECURITY;
ALTER TABLE private.login_attempt ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.login_attempt FORCE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION private.current_org() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$ SELECT organization_id FROM private.auth_context WHERE pid = pg_backend_pid() $$;

CREATE OR REPLACE FUNCTION private.current_user_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$ SELECT user_id FROM private.auth_context WHERE pid = pg_backend_pid() $$;

CREATE OR REPLACE FUNCTION private.current_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$ SELECT role FROM private.auth_context WHERE pid = pg_backend_pid() $$;

CREATE OR REPLACE FUNCTION private.current_membership() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$ SELECT membership_id FROM private.auth_context WHERE pid = pg_backend_pid() $$;

CREATE OR REPLACE FUNCTION private.clear_session() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = private, public
AS $$ DELETE FROM private.auth_context WHERE pid = pg_backend_pid() $$;

CREATE OR REPLACE FUNCTION private.bind_session(p_token_hash text)
RETURNS TABLE (
  user_id uuid,
  organization_id uuid,
  role text,
  email text,
  display_name text,
  mfa_passed boolean,
  email_verified boolean,
  membership_id uuid
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  rec record;
BEGIN
  SELECT u.id AS user_id, m.organization_id, m.role, u.email, m.display_name,
         s.mfa_passed, (u.email_verified_at IS NOT NULL) AS email_verified, m.id AS membership_id
    INTO rec
  FROM session s
  JOIN app_user u ON u.id = s.user_id
  JOIN membership m ON m.user_id = u.id AND m.state = 'active'
  WHERE s.token_hash = p_token_hash AND s.expires_at > now()
  LIMIT 1;
  IF rec IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO private.auth_context AS ctx (pid, user_id, organization_id, role, membership_id)
  VALUES (pg_backend_pid(), rec.user_id, rec.organization_id, rec.role, rec.membership_id)
  ON CONFLICT (pid) DO UPDATE
    SET user_id = EXCLUDED.user_id,
        organization_id = EXCLUDED.organization_id,
        role = EXCLUDED.role,
        membership_id = EXCLUDED.membership_id;
  user_id := rec.user_id;
  organization_id := rec.organization_id;
  role := rec.role;
  email := rec.email;
  display_name := rec.display_name;
  mfa_passed := rec.mfa_passed;
  email_verified := rec.email_verified;
  membership_id := rec.membership_id;
  RETURN NEXT;
END;
$$;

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
BEGIN
  IF char_length(trim(p_name)) < 2 OR char_length(trim(p_name)) > 80
     OR char_length(trim(p_business)) < 2 OR char_length(trim(p_business)) > 80
     OR char_length(trim(p_email)) < 3 OR char_length(trim(p_email)) > 200 THEN
    RAISE EXCEPTION 'invalid' USING ERRCODE = 'check_violation';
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

CREATE OR REPLACE FUNCTION private.consume_verification(p_token_hash text)
RETURNS TABLE (user_id uuid, email text, role text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  uid uuid;
BEGIN
  UPDATE email_token
     SET used_at = now()
   WHERE token_hash = p_token_hash AND purpose = 'verify' AND used_at IS NULL AND expires_at > now()
  RETURNING email_token.user_id INTO uid;
  IF uid IS NULL THEN
    RETURN;
  END IF;
  UPDATE app_user SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = uid;
  RETURN QUERY
  SELECT app_user.id, app_user.email, membership.role
  FROM app_user
  JOIN membership ON membership.user_id = app_user.id
  WHERE app_user.id = uid;
END;
$$;

CREATE OR REPLACE FUNCTION private.login_lookup(p_email text)
RETURNS TABLE (
  user_id uuid,
  password_hash text,
  email_verified boolean,
  mfa_confirmed boolean,
  role text,
  organization_id uuid
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$
  SELECT u.id, u.password_hash, (u.email_verified_at IS NOT NULL),
         EXISTS (SELECT 1 FROM mfa_totp t WHERE t.user_id = u.id AND t.confirmed_at IS NOT NULL),
         m.role, m.organization_id
  FROM app_user u
  JOIN membership m ON m.user_id = u.id AND m.state = 'active'
  WHERE u.email = lower(trim(p_email))
$$;

CREATE OR REPLACE FUNCTION private.login_blocked(p_email text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$
  SELECT count(*) >= 8
  FROM private.login_attempt
  WHERE email = lower(trim(p_email)) AND at > now() - interval '15 minutes'
$$;

CREATE OR REPLACE FUNCTION private.note_login_failure(p_email text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = private, public
AS $$
  INSERT INTO private.login_attempt (email) VALUES (lower(trim(p_email)));
  DELETE FROM private.login_attempt WHERE at < now() - interval '1 day';
$$;

CREATE OR REPLACE FUNCTION private.clear_login_failures(p_email text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = private, public
AS $$ DELETE FROM private.login_attempt WHERE email = lower(trim(p_email)) $$;

CREATE OR REPLACE FUNCTION private.create_session(
  p_user_id uuid,
  p_token_hash text,
  p_expires timestamptz,
  p_mfa_passed boolean
) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = private, public
AS $$
  INSERT INTO session (id, user_id, token_hash, expires_at, mfa_passed)
  VALUES (gen_random_uuid(), p_user_id, p_token_hash, p_expires, p_mfa_passed)
$$;

CREATE OR REPLACE FUNCTION private.delete_session(p_token_hash text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = private, public
AS $$ DELETE FROM session WHERE token_hash = p_token_hash $$;

CREATE OR REPLACE FUNCTION private.pass_mfa(p_token_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  uid uuid;
BEGIN
  SELECT user_id INTO uid FROM session WHERE token_hash = p_token_hash AND expires_at > now();
  IF uid IS NULL OR NOT EXISTS (SELECT 1 FROM mfa_totp WHERE user_id = uid AND confirmed_at IS NOT NULL) THEN
    RETURN false;
  END IF;
  UPDATE session SET mfa_passed = true WHERE token_hash = p_token_hash;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION private.mfa_status(p_user_id uuid)
RETURNS TABLE (secret text, confirmed boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$
  SELECT mfa_totp.secret, confirmed_at IS NOT NULL
  FROM mfa_totp WHERE user_id = p_user_id
$$;

CREATE OR REPLACE FUNCTION private.save_mfa_secret(p_user_id uuid, p_secret text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  stored text;
BEGIN
  INSERT INTO mfa_totp (user_id, secret) VALUES (p_user_id, p_secret)
  ON CONFLICT (user_id) DO NOTHING;
  SELECT secret INTO stored FROM mfa_totp WHERE user_id = p_user_id AND confirmed_at IS NULL;
  RETURN stored;
END;
$$;

CREATE OR REPLACE FUNCTION private.confirm_mfa(p_user_id uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = private, public
AS $$ UPDATE mfa_totp SET confirmed_at = coalesce(confirmed_at, now()) WHERE user_id = p_user_id $$;

CREATE OR REPLACE FUNCTION private.session_user(p_token_hash text)
RETURNS TABLE (user_id uuid, role text, email text, display_name text, mfa_passed boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$
  SELECT u.id, m.role, u.email, m.display_name, s.mfa_passed
  FROM session s
  JOIN app_user u ON u.id = s.user_id
  JOIN membership m ON m.user_id = u.id AND m.state = 'active'
  WHERE s.token_hash = p_token_hash AND s.expires_at > now() AND u.email_verified_at IS NOT NULL
$$;

CREATE OR REPLACE FUNCTION private.invite_member(p_name text, p_email text)
RETURNS TABLE (token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  org uuid;
  seats bigint;
  uid uuid := gen_random_uuid();
  raw text := encode(gen_random_bytes(32), 'hex');
BEGIN
  IF private.current_role() IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = 'insufficient_privilege';
  END IF;
  org := private.current_org();
  IF char_length(trim(p_name)) < 2 OR char_length(trim(p_email)) < 3 THEN
    RAISE EXCEPTION 'invalid_invite' USING ERRCODE = '22023';
  END IF;
  SELECT count(*) INTO seats FROM membership
  WHERE organization_id = org AND state IN ('active', 'invited');
  IF seats >= 2 THEN
    RAISE EXCEPTION 'seat_cap' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO app_user (id, email, password_hash) VALUES (uid, lower(trim(p_email)), '!');
  INSERT INTO membership (id, organization_id, user_id, role, display_name, state)
  VALUES (gen_random_uuid(), org, uid, 'member', trim(p_name), 'invited');
  INSERT INTO user_preference (organization_id, user_id) VALUES (org, uid);
  INSERT INTO email_token (user_id, token_hash, purpose, expires_at)
  VALUES (uid, encode(digest(raw, 'sha256'), 'hex'), 'invite', now() + interval '7 days');
  RETURN QUERY SELECT raw;
END;
$$;

CREATE OR REPLACE FUNCTION private.accept_invite(p_token_hash text, p_password_hash text)
RETURNS TABLE (invited_user_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  uid uuid;
BEGIN
  UPDATE email_token SET used_at = now()
  WHERE token_hash = p_token_hash AND purpose = 'invite' AND used_at IS NULL AND expires_at > now()
  RETURNING email_token.user_id INTO uid;
  IF uid IS NULL THEN
    RETURN;
  END IF;
  UPDATE app_user SET password_hash = p_password_hash, email_verified_at = coalesce(email_verified_at, now())
  WHERE id = uid;
  UPDATE membership SET state = 'active' WHERE membership.user_id = uid AND membership.state = 'invited';
  RETURN QUERY SELECT uid;
END;
$$;

CREATE OR REPLACE FUNCTION private.form_context(p_public_id text)
RETURNS TABLE (hours_start text, hours_end text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$
  SELECT o.hours_start, o.hours_end
  FROM form_source f
  JOIN organization o ON o.id = f.organization_id
  WHERE f.public_id = p_public_id AND f.enabled AND o.form_configured
$$;

CREATE OR REPLACE FUNCTION private.ingest_public_lead(
  p_public_id text,
  p_name text,
  p_contact text,
  p_contact_key text,
  p_service text,
  p_description text,
  p_due timestamptz
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = private, public
AS $$
DECLARE
  org uuid;
  owner uuid;
  lead_id uuid := gen_random_uuid();
  hours_start text;
  hours_end text;
BEGIN
  SELECT f.organization_id, o.hours_start, o.hours_end
    INTO org, hours_start, hours_end
  FROM form_source f
  JOIN organization o ON o.id = f.organization_id
  WHERE f.public_id = p_public_id AND f.enabled AND o.form_configured;
  IF org IS NULL THEN
    RETURN 'unavailable';
  END IF;
  IF (SELECT count(*) FROM form_hit WHERE public_id = p_public_id AND at > now() - interval '10 minutes') >= 30 THEN
    RETURN 'limited';
  END IF;
  INSERT INTO form_hit (public_id) VALUES (p_public_id);
  DELETE FROM form_hit WHERE at < now() - interval '1 day';
  IF char_length(trim(p_name)) < 1 OR char_length(trim(p_service)) < 1 OR char_length(p_contact_key) < 1 OR p_due <= now() THEN
    RETURN 'invalid';
  END IF;
  IF EXISTS (
    SELECT 1 FROM lead
    WHERE organization_id = org AND lower(name) = lower(trim(p_name)) AND contact_key = p_contact_key
  ) THEN
    RETURN 'duplicate';
  END IF;
  SELECT id INTO owner FROM membership
  WHERE organization_id = org AND role = 'owner' AND state = 'active'
  LIMIT 1;
  INSERT INTO lead (
    id, organization_id, name, service, source, contact, contact_key, owner_membership_id,
    description, lifecycle, due_at, created_at, version, created_by_user, hours_start_at_receipt, hours_end_at_receipt
  ) VALUES (
    lead_id, org, trim(p_name), trim(p_service), 'Website form', trim(p_contact), p_contact_key, owner,
    left(coalesce(p_description, ''), 2000), 'New', p_due, now(), 1, false, hours_start, hours_end
  );
  INSERT INTO lead_activity (id, organization_id, lead_id, kind, body, at, by_user)
  VALUES
    (gen_random_uuid(), org, lead_id, 'received', 'Lead received', now(), false),
    (gen_random_uuid(), org, lead_id, 'assigned', 'Assigned to the owner', now(), false),
    (gen_random_uuid(), org, lead_id, 'followup', 'Follow-up scheduled', now(), false);
  INSERT INTO follow_up (id, organization_id, lead_id, due_at, state)
  VALUES (gen_random_uuid(), org, lead_id, p_due, 'active');
  RETURN 'accepted';
END;
$$;

DROP POLICY IF EXISTS org_select ON organization;
DROP POLICY IF EXISTS org_update ON organization;
CREATE POLICY org_select ON organization FOR SELECT
  USING (id = private.current_org());
CREATE POLICY org_update ON organization FOR UPDATE
  USING (id = private.current_org() AND private.current_role() = 'owner')
  WITH CHECK (id = private.current_org() AND private.current_role() = 'owner');

DROP POLICY IF EXISTS member_select ON membership;
CREATE POLICY member_select ON membership FOR SELECT
  USING (organization_id = private.current_org());

DROP POLICY IF EXISTS pref_all ON user_preference;
CREATE POLICY pref_all ON user_preference FOR ALL
  USING (organization_id = private.current_org() AND user_id = private.current_user_id())
  WITH CHECK (organization_id = private.current_org() AND user_id = private.current_user_id());

DROP POLICY IF EXISTS lead_all ON lead;
CREATE POLICY lead_all ON lead FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());

DROP POLICY IF EXISTS activity_select ON lead_activity;
DROP POLICY IF EXISTS activity_insert ON lead_activity;
CREATE POLICY activity_select ON lead_activity FOR SELECT
  USING (organization_id = private.current_org());
CREATE POLICY activity_insert ON lead_activity FOR INSERT
  WITH CHECK (organization_id = private.current_org());

DROP POLICY IF EXISTS follow_all ON follow_up;
CREATE POLICY follow_all ON follow_up FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());

DROP POLICY IF EXISTS form_select ON form_source;
DROP POLICY IF EXISTS form_update ON form_source;
CREATE POLICY form_select ON form_source FOR SELECT
  USING (organization_id = private.current_org());
CREATE POLICY form_update ON form_source FOR UPDATE
  USING (organization_id = private.current_org() AND private.current_role() = 'owner')
  WITH CHECK (organization_id = private.current_org() AND private.current_role() = 'owner');

DROP POLICY IF EXISTS idem_select ON idempotency;
DROP POLICY IF EXISTS idem_insert ON idempotency;
CREATE POLICY idem_select ON idempotency FOR SELECT
  USING (organization_id = private.current_org());
CREATE POLICY idem_insert ON idempotency FOR INSERT
  WITH CHECK (organization_id = private.current_org());

DROP POLICY IF EXISTS audit_select ON audit_event;
DROP POLICY IF EXISTS audit_insert ON audit_event;
CREATE POLICY audit_select ON audit_event FOR SELECT
  USING (organization_id = private.current_org());
CREATE POLICY audit_insert ON audit_event FOR INSERT
  WITH CHECK (organization_id = private.current_org() AND actor_user_id = private.current_user_id());

DROP POLICY IF EXISTS note_select ON notification;
DROP POLICY IF EXISTS note_insert ON notification;
CREATE POLICY note_select ON notification FOR SELECT
  USING (organization_id = private.current_org());
CREATE POLICY note_insert ON notification FOR INSERT
  WITH CHECK (organization_id = private.current_org());

DROP POLICY IF EXISTS seat_select ON entitlement;
CREATE POLICY seat_select ON entitlement FOR SELECT
  USING (organization_id = private.current_org());

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO activlead_app;
