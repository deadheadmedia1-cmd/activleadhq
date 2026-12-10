DO $$
DECLARE
  constraint_name text;
BEGIN
  SELECT con.conname INTO constraint_name
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
  WHERE rel.relname = 'user_preference'
    AND nsp.nspname = 'public'
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) ILIKE '%palette%';
  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE user_preference DROP CONSTRAINT %I', constraint_name);
  END IF;
END $$;

ALTER TABLE user_preference
  ADD CONSTRAINT user_preference_palette_check
  CHECK (palette IN ('cobalt', 'teal', 'indigo', 'violet'));
