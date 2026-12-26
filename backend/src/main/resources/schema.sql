-- Runs before Hibernate updates the tables. Version 2.0 had required columns that 2.1 no longer fills in,
-- so in a database created by 2.0 they need a default value. In a new database nothing happens.
ALTER TABLE IF EXISTS "day_logs" ALTER COLUMN IF EXISTS "waterMl" SET DEFAULT 0;
ALTER TABLE IF EXISTS "body_metrics" ALTER COLUMN IF EXISTS "imported" SET DEFAULT FALSE;
