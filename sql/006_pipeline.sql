ALTER TABLE lead ADD COLUMN IF NOT EXISTS qualification text NOT NULL DEFAULT 'Unreviewed';
ALTER TABLE lead ADD COLUMN IF NOT EXISTS stage text;
ALTER TABLE lead ADD COLUMN IF NOT EXISTS opportunity_value_minor integer;
ALTER TABLE lead ADD COLUMN IF NOT EXISTS stage_reason text NOT NULL DEFAULT '';

ALTER TABLE lead DROP CONSTRAINT IF EXISTS lead_qualification_check;
ALTER TABLE lead ADD CONSTRAINT lead_qualification_check
  CHECK (qualification IN ('Unreviewed', 'Qualified', 'Disqualified', 'Nurture'));

ALTER TABLE lead DROP CONSTRAINT IF EXISTS lead_stage_check;
ALTER TABLE lead ADD CONSTRAINT lead_stage_check
  CHECK (stage IS NULL OR stage IN ('Discovery', 'Proposal', 'Negotiation', 'Won', 'Lost'));
