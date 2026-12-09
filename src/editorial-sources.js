const TYPES = new Set(["law","government","court","academic","news","book","official_document","other"]);
const STATES = new Set(["pending","verified","rejected"]);
const MAX_URL = 2048;

export function validateEditorialSource(input, { partial = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, error: "Body mesti berbentuk objek JSON." };
  const allowed = ["source_type","title","publisher","source_url","published_date","verification_status","verification_notes"];
  const unknown = Object.keys(input).filter((key) => !allowed.includes(key));
  if (unknown.length) return { ok: false, error: "Medan tidak dibenarkan: " + unknown.join(", ") };
  const output = {};
  for (const field of ["source_type","title","source_url"]) {
    if (!partial || Object.hasOwn(input, field)) {
      if (typeof input[field] !== "string" || !input[field].trim()) return { ok: false, error: field + " wajib diisi." };
      output[field] = input[field].trim();
    }
  }
  if (Object.hasOwn(input, "source_type") && !TYPES.has(output.source_type)) return { ok: false, error: "Jenis sumber tidak sah." };
  if (Object.hasOwn(input, "title") && output.title.length > 240) return { ok: false, error: "Tajuk sumber melebihi 240 aksara." };
  if (Object.hasOwn(input, "source_url")) {
    if (output.source_url.length > MAX_URL) return { ok: false, error: "URL sumber terlalu panjang." };
    try {
      const url = new URL(output.source_url);
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || !url.hostname.includes(".")) throw new Error();
      output.source_url = url.toString();
    } catch { return { ok: false, error: "URL sumber mesti alamat HTTP atau HTTPS yang sah." }; }
  }
  if (Object.hasOwn(input, "publisher")) {
    if (typeof input.publisher !== "string" || input.publisher.length > 180) return { ok: false, error: "Penerbit sumber tidak sah." };
    output.publisher = input.publisher.trim();
  }
  if (Object.hasOwn(input, "published_date")) {
    if (input.published_date !== null && (typeof input.published_date !== "string" || !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(input.published_date))) return { ok: false, error: "Tarikh penerbitan mesti YYYY, YYYY-MM atau YYYY-MM-DD." };
    output.published_date = input.published_date;
  }
  if (Object.hasOwn(input, "verification_status")) {
    if (!STATES.has(input.verification_status)) return { ok: false, error: "Status pengesahan sumber tidak sah." };
    output.verification_status = input.verification_status;
  }
  if (Object.hasOwn(input, "verification_notes")) {
    if (typeof input.verification_notes !== "string" || input.verification_notes.length > 4000) return { ok: false, error: "Nota pengesahan tidak sah atau terlalu panjang." };
    output.verification_notes = input.verification_notes.trim();
  }
  return { ok: true, value: output };
}
