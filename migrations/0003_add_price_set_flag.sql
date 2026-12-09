ALTER TABLE books ADD COLUMN price_set INTEGER NOT NULL DEFAULT 0 CHECK (price_set IN (0, 1));
UPDATE books SET price_set = 1 WHERE status = 'published' OR price_minor > 0;
