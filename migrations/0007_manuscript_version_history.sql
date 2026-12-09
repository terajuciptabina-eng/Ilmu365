CREATE TABLE IF NOT EXISTS ebook_versions (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  object_key TEXT NOT NULL UNIQUE,
  file_size INTEGER NOT NULL CHECK (file_size >= 0),
  uploaded_by TEXT NOT NULL,
  uploaded_at TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (book_id, version_number)
);
CREATE INDEX IF NOT EXISTS idx_ebook_versions_book ON ebook_versions(book_id, version_number DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ebook_versions_one_active ON ebook_versions(book_id) WHERE is_active = 1;
INSERT OR IGNORE INTO ebook_versions (id, book_id, version_number, object_key, file_size, uploaded_by, uploaded_at, is_active)
SELECT lower(hex(randomblob(16))), id, 1, private_ebook_key, 0, COALESCE(created_by, 'legacy'), COALESCE(ebook_uploaded_at, updated_at), 1
FROM books
WHERE private_ebook_key IS NOT NULL AND private_ebook_key <> '';
