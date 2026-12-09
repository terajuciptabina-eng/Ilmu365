-- ILM009 is staged in the editorial queue with the publisher-confirmed price.
-- Rights permission was confirmed by the publisher in the project conversation.
-- Editorial/legal review remains pending; this migration intentionally does NOT publish the title.
INSERT OR IGNORE INTO books (
  id, slug, title, author, category_slug, description,
  price_minor, price_set, is_featured, currency, cover_path, sample_path,
  status, rights_confirmed, editorial_approved, editorial_notes, created_by
) VALUES (
  '00000000-0000-4000-8000-000000000009',
  'ngo-atau-polis-siapa-memberikan-mereka-kuasa',
  'NGO ATAU POLIS? Siapa Memberikan Mereka Kuasa?',
  'Sukhairi bin Napiah',
  'undang-undang-dan-hak-rakyat',
  'Buku ini membincangkan peranan NGO, batas kuasa, budaya terjah, hak rakyat, proses undang-undang dan tanggungjawab masyarakat di Malaysia. Kandungan disediakan untuk pendidikan dan pengetahuan umum, bukan nasihat guaman bagi kes tertentu.',
  990, 1, 0, 'MYR',
  'assets/covers/ngo-atau-polis-cover.svg',
  NULL,
  'review', 1, 0,
  'Kebenaran penerbitan daripada penulis disahkan oleh penerbit. Semakan editorial, sumber, rujukan dan risiko undang-undang masih perlu dilengkapkan sebelum kelulusan penerbitan.',
  'ILMU365 publisher confirmation'
);
