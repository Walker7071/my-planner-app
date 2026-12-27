-- Runs before Hibernate updates the tables. Version 2.0 had required columns that 2.1 no longer fills in,
-- so in a database created by 2.0 they need a default value. In a new database nothing happens.
ALTER TABLE IF EXISTS "day_logs" ALTER COLUMN IF EXISTS "waterMl" SET DEFAULT 0;
ALTER TABLE IF EXISTS "body_metrics" ALTER COLUMN IF EXISTS "imported" SET DEFAULT FALSE;
-- Until 2.3 the reps of a plan were a number; now they can be a range, such as 6-8.
ALTER TABLE IF EXISTS "workout_plan_items" ALTER COLUMN IF EXISTS "reps" SET DATA TYPE VARCHAR(255);
