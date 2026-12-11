-- Author identity is independent from system administration.
-- An Admin may own an Author profile; an Author never receives an admin role.
CREATE TABLE IF NOT EXISTS author_profiles (
  id TEXT PRIMARY KEY,
  customer_id TEXT UNIQUE REFERENCES customers(id) ON DELETE CASCADE,
  admin_user_id TEXT UNIQUE REFERENCES admin_users(id) ON DELETE CASCADE,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','rejected','suspended')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((customer_id IS NOT NULL AND admin_user_id IS NULL) OR (customer_id IS NULL AND admin_user_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_author_profiles_status ON author_profiles(status, created_at DESC);
ALTER TABLE books ADD COLUMN author_profile_id TEXT REFERENCES author_profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_books_author_profile ON books(author_profile_id, updated_at DESC);
