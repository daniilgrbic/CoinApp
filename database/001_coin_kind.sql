-- Migration 001: classify each coin as regular, commemorative, collector, or bullion.
--   regular:       circulating issue
--   commemorative: commemorative issue, put into circulation
--   collector:     commemorative issue never put into circulation (e.g. Paris 2024 Olympics 2 euro)
--   bullion:       bullion coin (none owned yet)
--
-- Run once, after 000_initial_schema.sql. SQLite cannot add a column IF NOT EXISTS,
-- so running this twice fails.

ALTER TABLE coin ADD COLUMN kind TEXT NOT NULL DEFAULT 'regular'
  CHECK (kind IN ('regular', 'commemorative', 'collector', 'bullion'));
