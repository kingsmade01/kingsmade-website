-- Store a single published CMS snapshot, separate from editable CMS tables.
CREATE TABLE IF NOT EXISTS km_site_publication (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  payload_json TEXT NOT NULL,
  published_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
