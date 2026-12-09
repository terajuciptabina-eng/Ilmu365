ALTER TABLE ebook_versions ADD COLUMN qc_status TEXT NOT NULL DEFAULT 'not_checked' CHECK (qc_status IN ('not_checked','passed','review','failed'));
ALTER TABLE ebook_versions ADD COLUMN qc_report_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE ebook_versions ADD COLUMN page_count INTEGER NOT NULL DEFAULT 0 CHECK (page_count >= 0);
