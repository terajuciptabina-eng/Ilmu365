export const MAX_EBOOK_BYTES = 25 * 1024 * 1024;

export function validatePdfUpload(bytes) {
  if (!(bytes instanceof Uint8Array)) return { ok: false, status: 400, error: "Kandungan fail tidak sah." };
  if (bytes.byteLength === 0) return { ok: false, status: 400, error: "Fail PDF kosong." };
  if (bytes.byteLength > MAX_EBOOK_BYTES) return { ok: false, status: 413, error: "Fail melebihi had 25 MB." };
  const signature = String.fromCharCode(...bytes.subarray(0, 5));
  if (signature !== "%PDF-") return { ok: false, status: 415, error: "Kandungan fail bukan PDF yang sah." };
  return { ok: true };
}
