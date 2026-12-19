CREATE TABLE country (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,       -- canonical English name
  iso_code TEXT,                   -- ISO 3166-1 alpha-2; for historical use direct ancestor (e.g. TR for Ottoman Empire)
  name_local TEXT,                 -- native-language name
  notes TEXT                       -- other details (validity years, language, aliases) until split out
);

CREATE TABLE coin (
  id INTEGER PRIMARY KEY,
  country_id INTEGER REFERENCES country(id),
  title TEXT,
  description TEXT,
  nominal_value TEXT,              -- includes currency, e.g. '20 Dinara', '10 Euro Cent'
  year TEXT,                       -- free text, e.g. '2026' or '2002, 2004'
  unc_count INTEGER NOT NULL DEFAULT 0 CHECK (unc_count >= 0),
  old_count INTEGER NOT NULL DEFAULT 0 CHECK (old_count >= 0),
  notes TEXT
);
