ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_identity jsonb NOT NULL DEFAULT '{}'::jsonb;
