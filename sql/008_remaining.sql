ALTER TABLE organization ADD COLUMN IF NOT EXISTS white_label boolean NOT NULL DEFAULT false;
ALTER TABLE organization ADD COLUMN IF NOT EXISTS public_label text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS prospect (
  id text PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  name text NOT NULL,
  website text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  status text NOT NULL CHECK (status IN ('pending', 'reviewed', 'approved', 'rejected'))
);

CREATE TABLE IF NOT EXISTS enrichment (
  organization_id uuid NOT NULL REFERENCES organization (id) ON DELETE CASCADE,
  lead_id text NOT NULL,
  company text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  PRIMARY KEY (organization_id, lead_id)
);

ALTER TABLE prospect ENABLE ROW LEVEL SECURITY;
ALTER TABLE prospect FORCE ROW LEVEL SECURITY;
ALTER TABLE enrichment ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrichment FORCE ROW LEVEL SECURITY;

REVOKE ALL ON prospect, enrichment FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON prospect, enrichment TO activlead_app;

DROP POLICY IF EXISTS prospect_all ON prospect;
CREATE POLICY prospect_all ON prospect FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());
DROP POLICY IF EXISTS enrichment_all ON enrichment;
CREATE POLICY enrichment_all ON enrichment FOR ALL
  USING (organization_id = private.current_org())
  WITH CHECK (organization_id = private.current_org());

CREATE OR REPLACE FUNCTION private.form_brand(p_public_id text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = private, public
AS $$
  SELECT CASE
    WHEN o.white_label AND length(trim(o.public_label)) >= 2 THEN trim(o.public_label)
    ELSE NULL
  END
  FROM form_source f
  JOIN organization o ON o.id = f.organization_id
  WHERE f.public_id = p_public_id AND f.enabled AND o.form_configured
$$;

REVOKE ALL ON FUNCTION private.form_brand(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.form_brand(text) TO activlead_app;
