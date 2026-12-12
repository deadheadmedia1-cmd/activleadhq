CREATE TABLE IF NOT EXISTS private.pilot_allow (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pilot_allow_email_normalized CHECK (
    email = lower(btrim(email))
    AND position('@' in email) > 1
    AND char_length(email) <= 200
  )
);

REVOKE ALL ON TABLE private.pilot_allow FROM PUBLIC;
REVOKE ALL ON TABLE private.pilot_allow FROM activlead_app;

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
  IF NOT EXISTS (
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

REVOKE ALL ON FUNCTION private.signup(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.signup(text, text, text, text) TO activlead_app;
