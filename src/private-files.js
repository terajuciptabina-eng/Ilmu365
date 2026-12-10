export const MAX_EBOOK_BYTES = 25 * 1024 * 1024;

export function validatePdfUpload(bytes) {
  if (!(bytes instanceof Uint8Array)) return { ok: false, status: 400, error: "Kandungan fail tidak sah." };
  if (bytes.byteLength === 0) return { ok: false, status: 400, error: "Fail PDF kosong." };
  if (bytes.byteLength > MAX_EBOOK_BYTES) return { ok: false, status: 413, error: "Fail melebihi had 25 MB." };
  const signature = String.fromCharCode(...bytes.subarray(0, 5));
  if (signature !== "%PDF-") return { ok: false, status: 415, error: "Kandungan fail bukan PDF yang sah." };
  return { ok: true };
}

const PDF_TEXT = new TextDecoder("latin1");
export function inspectPdfQuality(bytes) {
  const validation = validatePdfUpload(bytes);
  if (!validation.ok) return {
    status: "failed",
    page_count: 0,
    metadata: { title: null, author: null },
    checks: [{ key: "file", status: "failed", message: validation.error }],
    warnings: []
  };
  const source = PDF_TEXT.decode(bytes);
  const header = /^%PDF-\d\.\d/.test(source.slice(0, 16));
  const hasEof = /%%EOF\s*$/.test(source);
  const hasStartXref = /startxref\s+\d+\s+%%EOF\s*$/.test(source);
  const pageCount = (source.match(/\/Type\s*\/Page\b/g) || []).length;
  const titleMatch = source.match(/\/Title\s*\(([^)]{1,500})\)/);
  const authorMatch = source.match(/\/Author\s*\(([^)]{1,300})\)/);
  const metadata = {
    title: titleMatch ? titleMatch[1].replace(/\\([()\\])/g, "$1").trim() : null,
    author: authorMatch ? authorMatch[1].replace(/\\([()\\])/g, "$1").trim() : null
  };
  const checks = [
    { key: "header", status: header ? "passed" : "failed", message: header ? "Pengepala PDF dikenal pasti." : "Pengepala PDF tidak lengkap." },
    { key: "eof", status: hasEof ? "passed" : "failed", message: hasEof ? "Penanda akhir PDF ditemui." : "Penanda akhir %%EOF tiada atau bukan di hujung fail." },
    { key: "xref", status: hasStartXref ? "passed" : "failed", message: hasStartXref ? "Rujukan silang akhir ditemui." : "Struktur startxref tidak ditemui sebelum %%EOF." },
    { key: "pages", status: pageCount > 0 ? "passed" : "failed", message: pageCount > 0 ? pageCount + " halaman dikesan daripada objek halaman." : "Tiada objek halaman PDF dapat dikesan." },
    { key: "size", status: bytes.byteLength <= MAX_EBOOK_BYTES ? "passed" : "failed", message: "Saiz fail " + (bytes.byteLength / 1024 / 1024).toFixed(2) + " MB." }
  ];
  const warnings = [];
  if (!metadata.title) warnings.push("Metadata tajuk PDF tiada; semak tajuk manuskrip secara editorial.");
  if (!metadata.author) warnings.push("Metadata penulis PDF tiada; semak nama penulis secara editorial.");
  const risky = [
    ["/JavaScript", "PDF mengandungi petunjuk JavaScript."],
    ["/JS", "PDF mengandungi petunjuk tindakan skrip."],
    ["/OpenAction", "PDF mengandungi tindakan automatik ketika dibuka."],
    ["/Launch", "PDF mengandungi tindakan Launch."],
    ["/EmbeddedFile", "PDF mengandungi fail terbenam."]
  ];
  for (const [token, message] of risky) if (source.includes(token)) warnings.push(message);
  const failed = checks.some(check => check.status === "failed");
  const suspicious = risky.some(([token]) => source.includes(token));
  return {
    status: failed ? "failed" : suspicious ? "review" : "passed",
    page_count: pageCount,
    metadata,
    checks,
    warnings,
    inspected_at: new Date().toISOString()
  };
}


export const MAX_COVER_BYTES = 8 * 1024 * 1024;

export function validateCoverUpload(bytes, contentType) {
  if (!(bytes instanceof Uint8Array)) return { ok: false, status: 400, error: "Kandungan imej tidak sah." };
  if (bytes.byteLength === 0) return { ok: false, status: 400, error: "Fail imej kosong." };
  if (bytes.byteLength > MAX_COVER_BYTES) return { ok: false, status: 413, error: "Imej cover melebihi had 8 MB." };
  const type = String(contentType || "").split(";")[0].trim().toLowerCase();
  const signatures = {
    "image/jpeg": bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
    "image/png": bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a,
    "image/webp": bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  };
  if (!Object.hasOwn(signatures, type)) return { ok: false, status: 415, error: "Format cover mesti JPEG, PNG atau WebP." };
  if (!signatures[type]) return { ok: false, status: 415, error: "Kandungan fail tidak sepadan dengan format imej." };
  return { ok: true, contentType: type, extension: type === "image/jpeg" ? "jpg" : type === "image/png" ? "png" : "webp" };
}


export function canUploadManuscript(book) {
  if (!book || book.status === "archived") return false;
  if (book.status === "published" && Boolean(book.private_ebook_key)) return false;
  return true;
}
