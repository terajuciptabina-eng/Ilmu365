CREATE TABLE IF NOT EXISTS editorial_sources (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK (source_type IN ('law','government','court','academic','news','book','official_document','other')),
  title TEXT NOT NULL,
  publisher TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL,
  published_date TEXT,
  accessed_at TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','rejected')),
  verification_notes TEXT NOT NULL DEFAULT '',
  added_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_editorial_sources_book ON editorial_sources(book_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_editorial_sources_status ON editorial_sources(verification_status, updated_at DESC);
