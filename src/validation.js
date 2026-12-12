const ALLOWED_STATUSES = new Set(["draft", "review", "approved", "published", "archived"]);
export function slugify(value) {
  return String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 160);
}
export function validateBookInput(input, { partial = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, error: "Body mesti berbentuk objek JSON." };
  const fields = ["title", "author", "category_slug", "description", "price_minor", "royalty_rate_bps", "is_featured", "status", "rights_confirmed", "editorial_approved", "editorial_notes", "cover_path", "sample_path", "god_mode_override", "override_reason"];
  const unknown = Object.keys(input).filter((key) => !fields.includes(key));
  if (unknown.length) return { ok: false, error: "Medan tidak dibenarkan: " + unknown.join(", ") };
  const output = {};
  for (const field of ["title", "author", "category_slug"]) {
    if (!partial || Object.hasOwn(input, field)) {
      if (typeof input[field] !== "string" || !input[field].trim()) return { ok: false, error: field + " wajib diisi." };
      output[field] = input[field].trim();
    }
  }
  if (Object.hasOwn(input, "title") && input.title.trim().length > 180) return { ok: false, error: "Tajuk melebihi had 180 aksara." };
  if (Object.hasOwn(input, "author") && input.author.trim().length > 120) return { ok: false, error: "Nama penulis melebihi had 120 aksara." };
  if (Object.hasOwn(input, "god_mode_override")) {
    if (typeof input.god_mode_override !== "boolean") return { ok: false, error: "god_mode_override mesti boolean." };
    output.god_mode_override = input.god_mode_override;
  }
  if (Object.hasOwn(input, "override_reason")) {
    if (typeof input.override_reason !== "string" || input.override_reason.trim().length < 10 || input.override_reason.trim().length > 1000) return { ok: false, error: "Sebab God Mode mesti antara 10 hingga 1000 aksara." };
    output.override_reason = input.override_reason.trim();
  }
  if (Object.hasOwn(input, "description")) {
    if (typeof input.description !== "string" || input.description.length > 5000) return { ok: false, error: "Deskripsi tidak sah atau terlalu panjang." };
    output.description = input.description.trim();
  }
  if (Object.hasOwn(input, "price_minor")) {
    if (input.price_minor === null) { output.price_minor = 0; output.price_set = 0; }
    else {
      if (!Number.isSafeInteger(input.price_minor) || input.price_minor < 0 || input.price_minor > 100000000) return { ok: false, error: "Harga mesti nombor integer sen MYR yang sah atau kosong untuk belum ditetapkan." };
      output.price_minor = input.price_minor;
      output.price_set = 1;
    }
  }
  if (Object.hasOwn(input, "royalty_rate_bps")) {
    if (input.royalty_rate_bps === null) output.royalty_rate_bps = null;
    else if (!Number.isSafeInteger(input.royalty_rate_bps) || input.royalty_rate_bps < 0 || input.royalty_rate_bps > 10000)
      return { ok: false, error: "Kadar royalti mesti antara 0% hingga 100%." };
    else output.royalty_rate_bps = input.royalty_rate_bps;
  }
  if (Object.hasOwn(input, "royalty_rate_bps")) {
    if (input.royalty_rate_bps === null) output.royalty_rate_bps = null;
    else if (!Number.isSafeInteger(input.royalty_rate_bps) || input.royalty_rate_bps < 0 || input.royalty_rate_bps > 10000)
      return { ok: false, error: "Kadar royalti mesti antara 0% hingga 100%." };
    else output.royalty_rate_bps = input.royalty_rate_bps;
  }
  if (Object.hasOwn(input, "is_featured")) {
    if (typeof input.is_featured !== "boolean") return { ok: false, error: "is_featured mesti boolean." };
    output.is_featured = input.is_featured ? 1 : 0;
  }
  if (Object.hasOwn(input, "status")) {
    if (!ALLOWED_STATUSES.has(input.status)) return { ok: false, error: "Status penerbitan tidak sah." };
    output.status = input.status;
  }
  if (output.god_mode_override === true && (output.status !== "published" || !output.override_reason)) return { ok: false, error: "God Mode menerbitkan buku terus sebagai kelulusan muktamad dan memerlukan sebab audit." };
  if (output.override_reason && output.god_mode_override !== true) return { ok: false, error: "Sebab override hanya dibenarkan bersama God Mode." };
  for (const field of ["rights_confirmed", "editorial_approved"]) {
    if (Object.hasOwn(input, field)) {
      if (typeof input[field] !== "boolean") return { ok: false, error: field + " mesti boolean." };
      output[field] = input[field] ? 1 : 0;
    }
  }
  if (Object.hasOwn(input, "editorial_notes")) {
    if (typeof input.editorial_notes !== "string" || input.editorial_notes.length > 5000) return { ok: false, error: "Nota editorial tidak sah atau terlalu panjang." };
    output.editorial_notes = input.editorial_notes.trim();
  }
  for (const field of ["cover_path", "sample_path"]) {
    if (Object.hasOwn(input, field)) {
      if (input[field] !== null && (typeof input[field] !== "string" || input[field].length > 500 || /^https?:/i.test(input[field]))) return { ok: false, error: field + " mesti laluan aset dalaman yang sah." };
      output[field] = input[field];
    }
  }
  return { ok: true, value: output };
}
export function canTransitionStatus(currentStatus, nextStatus, book) {
  if (currentStatus === nextStatus) return true;
  const transitions = { draft: ["review"], review: ["approved"], approved: ["published"], published: ["archived"], archived: [] };
  if (!transitions[currentStatus]?.includes(nextStatus)) return false;
  if (nextStatus === "approved" || nextStatus === "published") {
    if (Number(book.rights_confirmed) !== 1 || Number(book.editorial_approved) !== 1) return false;
  }
  if (nextStatus === "published") return Number(book.price_set) === 1;
  return true;
}
