import { authenticateAdmin, adminAuthRoute } from "./auth.js";
import { authenticateCustomer, customerAuthRoute } from "./customer-auth.js";
import { socialAuthRoute } from "./social-auth.js";
import { paymentRoute, reconcilePaymentOrder, settleAdminPaymentOrder, checkToyyibPayGateway, getPaymentModeSettings, updatePaymentModeSettings } from "./payments.js";
import { deliverPendingOrderNotifications, deliverPendingAuthorNotifications, queueAuthorWorkflowNotification } from "./transactional-email.js";
import { validateEditorialSource } from "./editorial-sources.js";
import { adminHtml } from "./admin.js";
import { authorHtml } from "./author-dashboard.js";
import { authorRoute, adminAuthorPayoutRoute } from "./author.js";
import { canTransitionStatus, slugify, validateBookInput } from "./validation.js";
import { validatePdfUpload, inspectPdfQuality, MAX_EBOOK_BYTES, validateCoverUpload, MAX_COVER_BYTES, canUploadManuscript } from "./private-files.js";

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };
const MAX_BODY_BYTES = 64 * 1024;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } });
}
function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean);
}
function corsHeaders(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return {};
  if (origin === new URL(request.url).origin) return { "access-control-allow-origin": origin, "vary": "Origin" };
  if (!allowedOrigins(env).includes(origin)) return null;
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
    "access-control-allow-headers": "Content-Type, Authorization",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}
async function readJson(request) {
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) return { ok: false, status: 413, error: "Permintaan terlalu besar." };
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return { ok: false, status: 413, error: "Permintaan terlalu besar." };
  try { return { ok: true, value: JSON.parse(raw) }; }
  catch { return { ok: false, status: 400, error: "Format JSON tidak sah." }; }
}
async function audit(env, actor, action, resourceType, resourceId, details = {}) {
  await env.DB.prepare("INSERT INTO admin_audit (id, actor_email, action, resource_type, resource_id, details_json) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(crypto.randomUUID(), actor, action, resourceType, resourceId, JSON.stringify(details)).run();
}
async function publicCategories(env) {
  const { results } = await env.DB.prepare("SELECT slug, name FROM categories WHERE is_active = 1 ORDER BY sort_order, name").all();
  return json({ categories: results }, 200, { "cache-control": "public, max-age=60, s-maxage=300" });
}
async function publicBooks(url, env) {
  const params = url.searchParams;
  const limit = Math.min(100, Math.max(1, Number.parseInt(params.get("limit") || "24", 10) || 24));
  const offset = Math.max(0, Number.parseInt(params.get("offset") || "0", 10) || 0);
  const search = (params.get("q") || "").trim().slice(0, 100);
  const category = (params.get("category") || "").trim().slice(0, 160);
  const conditions = ["b.status = 'published'"];
  const bindings = [];
  if (category) { conditions.push("b.category_slug = ?"); bindings.push(category); }
  if (search) {
    conditions.push("(b.title LIKE ? OR b.author LIKE ? OR ap.display_name LIKE ? OR b.description LIKE ?)");
    const term = "%" + search + "%";
    bindings.push(term, term, term, term);
  }
  const where = conditions.join(" AND ");
  const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM books b LEFT JOIN author_profiles ap ON ap.id=b.author_profile_id WHERE " + where).bind(...bindings).first();
  const sql = "SELECT b.id, b.slug, b.title, COALESCE(ap.display_name, b.author) AS author, b.category_slug, c.name AS category, b.description, b.price_minor, b.price_set, b.is_featured, b.currency, b.cover_path, b.sample_path, b.published_at, b.updated_at, CASE WHEN b.price_set = 1 AND b.price_minor >= 0 AND b.private_ebook_key IS NOT NULL AND b.private_ebook_key != '' AND (b.rights_confirmed = 1 OR EXISTS (SELECT 1 FROM admin_audit aa WHERE aa.resource_type = 'book' AND aa.resource_id = b.id AND aa.action = 'book.god_mode_override' AND aa.details_json LIKE '%to_status%published%')) THEN 'available' ELSE 'unavailable' END AS availability FROM books b JOIN categories c ON c.slug = b.category_slug LEFT JOIN author_profiles ap ON ap.id=b.author_profile_id WHERE " + where + " ORDER BY b.published_at DESC LIMIT ? OFFSET ?";
  const { results } = await env.DB.prepare(sql).bind(...bindings, limit, offset).all();
  return json({ books: results.map(({ cover_path, ...book }) => {
    const coverVersion = encodeURIComponent(book.updated_at || book.published_at || "");
    const coverEndpoint = url.origin + "/api/books/" + book.id + "/cover?v=" + coverVersion;
    return {
      ...book,
      cover_url: cover_path ? coverEndpoint : null,
      cover_thumbnail_url: cover_path ? coverEndpoint + "&size=thumbnail" : null,
      share_url: url.origin + "/b/" + encodeURIComponent(book.slug) + "?v=2"
    };
  }), pagination: { total: count.total, limit, offset } }, 200, { "cache-control": "public, max-age=60, s-maxage=300" });
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
async function publicBookShare(slug, url, env) {
  const book = await env.DB.prepare("SELECT b.id, b.slug, b.title, COALESCE(ap.display_name,b.author) AS author, b.description, b.cover_path, b.updated_at, b.published_at FROM books b LEFT JOIN author_profiles ap ON ap.id=b.author_profile_id AND ap.status='active' WHERE b.slug = ? AND b.status = 'published' LIMIT 1").bind(slug).first();
  if (!book) return new Response("Buku tidak ditemui.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  const title = escapeHtml(book.title);
  const author = escapeHtml(book.author || "Tidak dinyatakan");
  const description = escapeHtml(book.description || ("Lihat maklumat buku " + (book.title || "ILMU 365") + " di ILMU 365."));
  const shareUrl = url.origin + "/b/" + encodeURIComponent(book.slug) + "?v=2";
  const imageUrl = book.cover_path ? url.origin + "/api/books/" + encodeURIComponent(book.id) + "/share-image?v=" + encodeURIComponent(book.updated_at || book.published_at || "") : "";
  const imageMeta = imageUrl ? '<meta property="og:image" content="' + escapeHtml(imageUrl) + '"><meta property="og:image:secure_url" content="' + escapeHtml(imageUrl) + '"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Kulit buku ' + title + '">' : "";
  const html = '<!doctype html><html lang="ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + ' | ILMU 365</title><meta name="description" content="' + description + '"><link rel="canonical" href="' + escapeHtml(shareUrl) + '"><meta property="og:type" content="book"><meta property="og:site_name" content="ILMU 365"><meta property="og:title" content="' + title + '"><meta property="og:description" content="' + description + '">' + imageMeta + '<meta property="og:url" content="' + escapeHtml(shareUrl) + '"><meta name="twitter:card" content="' + (imageUrl ? "summary_large_image" : "summary") + '"><meta name="twitter:title" content="' + title + '"><meta name="twitter:description" content="' + description + '">' + (imageUrl ? '<meta name="twitter:image" content="' + escapeHtml(imageUrl) + '">' : "") + '<meta name="author" content="' + author + '"><script>location.replace("/?book=" + encodeURIComponent(' + JSON.stringify(book.slug) + '));</script></head><body><main><h1>' + title + '</h1><p>Oleh ' + author + '</p><p>' + description + '</p><a href="/?book=' + encodeURIComponent(book.slug) + '">Buka buku di ILMU 365</a></main></body></html>';
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60, s-maxage=300", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" } });
}

async function publicBookShareImage(id, env) {
  if (!env.EBOOKS_BUCKET) return json({ error: "Storan imej belum tersedia." }, 503);
  if (!env.IMAGES) return json({ error: "Pemproses imej belum tersedia." }, 503);
  const book = await env.DB.prepare("SELECT cover_path FROM books WHERE id = ? AND status = 'published'").bind(id).first();
  if (!book?.cover_path || !book.cover_path.startsWith("covers/")) return json({ error: "Cover buku belum tersedia." }, 404);
  const object = await env.EBOOKS_BUCKET.get(book.cover_path);
  if (!object?.body) return json({ error: "Fail cover tidak ditemui." }, 404);
  const transformed = await env.IMAGES.input(object.body)
    .transform({ width: 1200, height: 630, fit: "pad", background: "#ffffff" })
    .output({ format: "image/jpeg", quality: 80 });
  return transformed.response({ headers: {
    "cache-control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800",
    "x-content-type-options": "nosniff",
    "access-control-allow-origin": "*"
  }});
}

async function publicBookCover(id, env, url) {
  if (!env.EBOOKS_BUCKET) return json({ error: "Storan imej belum tersedia." }, 503);
  const book = await env.DB.prepare("SELECT cover_path FROM books WHERE id = ?").bind(id).first();
  if (!book?.cover_path || !book.cover_path.startsWith("covers/")) return json({ error: "Cover buku belum tersedia." }, 404);
  const object = await env.EBOOKS_BUCKET.get(book.cover_path);
  if (!object) return json({ error: "Fail cover tidak ditemui." }, 404);
  const contentType = object.httpMetadata?.contentType || object.customMetadata?.contentType || "application/octet-stream";
  if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) return json({ error: "Format cover tidak sah." }, 415);
  if (url.searchParams.get("size") === "thumbnail" && env.IMAGES) {
    const thumbnail = await env.IMAGES.input(object.body)
      .transform({ width: 360, height: 540, fit: "contain", background: "#ffffff" })
      .output({ format: "image/webp", quality: 78 });
    return thumbnail.response({ headers: {
      "cache-control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800",
      "x-content-type-options": "nosniff",
      "access-control-allow-origin": "*"
    }});
  }
  return new Response(object.body, { status: 200, headers: {
    "content-type": contentType,
    "cache-control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800",
    "x-content-type-options": "nosniff"
  }});
}

async function uploadPrivateCover(request, id, env, actor) {
  if (request.method !== "PUT") return json({ error: "Kaedah tidak dibenarkan." }, 405, { allow: "PUT" });
  if (!env.EBOOKS_BUCKET) return json({ error: "Storan imej R2 belum dikonfigurasi." }, 503);
  const book = await env.DB.prepare("SELECT id, cover_path FROM books WHERE id = ?").bind(id).first();
  if (!book) return json({ error: "Buku tidak ditemui." }, 404);
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_COVER_BYTES) return json({ error: "Imej cover melebihi had 8 MB." }, 413);
  const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const bytes = new Uint8Array(await request.arrayBuffer());
  const validation = validateCoverUpload(bytes, contentType);
  if (!validation.ok) return json({ error: validation.error }, validation.status);
  const key = "covers/" + id + "/" + crypto.randomUUID() + "." + validation.extension;
  await env.EBOOKS_BUCKET.put(key, bytes, {
    httpMetadata: { contentType: validation.contentType, cacheControl: "public, max-age=300" },
    customMetadata: { bookId: id, uploadedBy: actor, assetType: "cover" }
  });
  try {
    await env.DB.prepare("UPDATE books SET cover_path = ?, updated_at = ? WHERE id = ?")
      .bind(key, new Date().toISOString(), id).run();
  } catch (error) {
    try { await env.EBOOKS_BUCKET.delete(key); } catch (cleanupError) { console.error("ILMU365 cover cleanup failed", cleanupError); }
    throw error;
  }
  if (book.cover_path && book.cover_path.startsWith("covers/") && book.cover_path !== key) {
    try { await env.EBOOKS_BUCKET.delete(book.cover_path); } catch (error) { console.error("ILMU365 previous cover cleanup failed", error); }
  }
  await audit(env, actor, "book.cover_uploaded", "book", id, { contentType: validation.contentType, bytes: bytes.byteLength });
  return json({ id, cover_path: key, cover_url: "/api/books/" + id + "/cover", uploaded: true });
}

async function listEbookVersions(bookId, env) {
  const book = await env.DB.prepare("SELECT id FROM books WHERE id = ?").bind(bookId).first();
  if (!book) return json({ error: "Buku tidak ditemui." }, 404);
  const { results } = await env.DB.prepare("SELECT id, version_number, file_size, uploaded_by, uploaded_at, is_active, qc_status, qc_report_json, page_count FROM ebook_versions WHERE book_id = ? ORDER BY version_number DESC").bind(bookId).all();
  return json({ versions: results });
}
async function restoreEbookVersion(bookId, versionId, env, actor) {
  const version = await env.DB.prepare("SELECT id, book_id, version_number, object_key, uploaded_at, is_active FROM ebook_versions WHERE id = ? AND book_id = ?").bind(versionId, bookId).first();
  if (!version) return json({ error: "Versi manuskrip tidak ditemui." }, 404);
  if (!version.is_active) {
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare("UPDATE ebook_versions SET is_active = 0 WHERE book_id = ?").bind(bookId),
      env.DB.prepare("UPDATE ebook_versions SET is_active = 1 WHERE id = ? AND book_id = ?").bind(versionId, bookId),
      env.DB.prepare("UPDATE books SET private_ebook_key = ?, ebook_uploaded_at = ?, updated_at = ? WHERE id = ?").bind(version.object_key, version.uploaded_at, now, bookId)
    ]);
    await audit(env, actor, "book.manuscript_version_restored", "book", bookId, { versionId, versionNumber: version.version_number });
  }
  return json({ id: bookId, restored: true, version_id: versionId, version_number: version.version_number });
}
async function uploadPrivateEbook(request, id, env, actor, allowPublishedVersion = false) {
  if (request.method !== "PUT") return json({ error: "Kaedah tidak dibenarkan." }, 405, { allow: "PUT" });
  if (!env.EBOOKS_BUCKET) return json({ error: "Storan e-buku peribadi belum dikonfigurasi." }, 503);
  const book = await env.DB.prepare("SELECT id, status, private_ebook_key FROM books WHERE id = ?").bind(id).first();
  if (!book) return json({ error: "Buku tidak ditemui." }, 404);
  if (book.status === "archived") return json({ error: "Buku yang telah diarkibkan tidak menerima upload manuskrip." }, 409);
  if (allowPublishedVersion && book.status !== "published") return json({ error: "Upload versi melalui aliran ini hanya dibenarkan untuk buku yang telah diterbitkan." }, 409);
  if (!allowPublishedVersion && !canUploadManuscript(book)) return json({ error: "Manuskrip buku terbit yang sedia ada hanya boleh dikemas kini melalui upload versi baharu." }, 409);
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_EBOOK_BYTES) return json({ error: "Fail melebihi had 25 MB." }, 413);
  const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/pdf") return json({ error: "Hanya fail PDF dibenarkan." }, 415);
  const bytes = new Uint8Array(await request.arrayBuffer());
  const validation = validatePdfUpload(bytes);
  if (!validation.ok) return json({ error: validation.error }, validation.status);
  const quality = inspectPdfQuality(bytes);
  const latest = await env.DB.prepare("SELECT COALESCE(MAX(version_number), 0) AS latest FROM ebook_versions WHERE book_id = ?").bind(id).first();
  const versionNumber = Number(latest?.latest || 0) + 1;
  const key = "books/" + id + "/" + crypto.randomUUID() + ".pdf";
  const versionId = crypto.randomUUID();
  const uploadedAt = new Date().toISOString();
  await env.EBOOKS_BUCKET.put(key, bytes, {
    httpMetadata: { contentType: "application/pdf", cacheControl: "private, no-store" },
    customMetadata: { bookId: id, uploadedBy: actor, versionNumber: String(versionNumber) }
  });
  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE ebook_versions SET is_active = 0 WHERE book_id = ?").bind(id),
      env.DB.prepare("INSERT INTO ebook_versions (id, book_id, version_number, object_key, file_size, uploaded_by, uploaded_at, is_active, qc_status, qc_report_json, page_count) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)").bind(versionId, id, versionNumber, key, bytes.byteLength, actor, uploadedAt, quality.status, JSON.stringify(quality), quality.page_count),
      env.DB.prepare("UPDATE books SET private_ebook_key = ?, ebook_uploaded_at = ?, updated_at = ? WHERE id = ?").bind(key, uploadedAt, uploadedAt, id)
    ]);
  } catch (error) {
    try { await env.EBOOKS_BUCKET.delete(key); } catch (cleanupError) { console.error("ILMU365 new version cleanup failed", cleanupError); }
    throw error;
  }
  await audit(env, actor, "book.manuscript_version_uploaded", "book", id, { versionId, versionNumber, bytes: bytes.byteLength, qcStatus: quality.status, pageCount: quality.page_count });
  return json({ id, uploaded: true, storage: "private", version_id: versionId, version_number: versionNumber, bytes: bytes.byteLength, quality }, 201);
}
async function adminAudit(url, env) {
  const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "50", 10) || 50));
  const offset = Math.max(0, Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0);
  const action = (url.searchParams.get("action") || "").trim().slice(0, 120);
  const resourceType = (url.searchParams.get("resource_type") || "").trim().slice(0, 40);
  const conditions = [];
  const bindings = [];
  if (action) { conditions.push("action LIKE ?"); bindings.push("%" + action + "%"); }
  if (resourceType) { conditions.push("resource_type = ?"); bindings.push(resourceType); }
  const where = conditions.length ? " WHERE " + conditions.join(" AND ") : "";
  const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM admin_audit" + where).bind(...bindings).first();
  const result = await env.DB.prepare("SELECT id, actor_email, action, resource_type, resource_id, details_json, created_at FROM admin_audit" + where + " ORDER BY created_at DESC LIMIT ? OFFSET ?").bind(...bindings, limit, offset).all();
  return json({ entries: result.results, pagination: { total: count.total, limit, offset } });
}



export async function adminCommerceOrders(url, env) {
  const allowedStatuses = new Set(["pending", "paid", "failed", "cancelled", "refunded"]);
  const limit = Math.min(100, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "50", 10) || 50));
  const offset = Math.max(0, Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0);
  const status = (url.searchParams.get("status") || "").trim().toLowerCase();
  const query = (url.searchParams.get("q") || "").trim().slice(0, 160);
  if (status && !allowedStatuses.has(status)) return json({ error: "Status pesanan tidak sah." }, 400);
  const conditions = [];
  const bindings = [];
  if (status) { conditions.push("o.status = ?"); bindings.push(status); }
  if (query) {
    conditions.push("(o.id LIKE ? OR o.customer_name LIKE ? OR o.customer_email LIKE ? OR o.bill_code LIKE ? OR o.payment_reference LIKE ?)");
    const pattern = "%" + query + "%";
    bindings.push(pattern, pattern, pattern, pattern, pattern);
  }
  const where = conditions.length ? " WHERE " + conditions.join(" AND ") : "";
  const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM commerce_orders o" + where).bind(...bindings).first();
  const result = await env.DB.prepare(
    "SELECT o.id, o.customer_id, o.customer_name, o.customer_email, o.customer_phone, o.subtotal_minor, o.currency, o.status, o.payment_mode, o.bill_code, o.payment_reference, o.paid_at, o.created_at, o.updated_at, COUNT(oi.id) AS item_count, GROUP_CONCAT(oi.title_snapshot, ' · ') AS item_titles FROM commerce_orders o LEFT JOIN commerce_order_items oi ON oi.order_id = o.id" + where + " GROUP BY o.id ORDER BY o.created_at DESC LIMIT ? OFFSET ?"
  ).bind(...bindings, limit, offset).all();
  const grouped = await env.DB.prepare("SELECT status, COUNT(*) AS order_count, COALESCE(SUM(subtotal_minor), 0) AS amount_minor FROM commerce_orders GROUP BY status").all();
  const summary = { total_orders: 0, total_amount_minor: 0, paid_orders: 0, paid_amount_minor: 0, pending_orders: 0, pending_amount_minor: 0, failed_orders: 0, cancelled_orders: 0, refunded_orders: 0 };
  for (const row of grouped.results || []) {
    const count = Number(row.order_count || 0), amount = Number(row.amount_minor || 0);
    summary.total_orders += count;
    summary.total_amount_minor += amount;
    if (row.status === "paid") { summary.paid_orders = count; summary.paid_amount_minor = amount; }
    if (row.status === "pending") { summary.pending_orders = count; summary.pending_amount_minor = amount; }
    if (row.status === "failed") summary.failed_orders = count;
    if (row.status === "cancelled") summary.cancelled_orders = count;
    if (row.status === "refunded") summary.refunded_orders = count;
  }
  return json({ orders: result.results || [], summary, pagination: { total: Number(count?.total || 0), limit, offset } });
}

async function customerLibrary(customer, env) {
  const result = await env.DB.prepare("SELECT b.id, b.slug, b.title, b.author, b.description, b.cover_path, b.currency, b.price_minor, e.created_at AS purchased_at, o.id AS order_id FROM commerce_entitlements e JOIN commerce_orders o ON o.id = e.order_id AND o.status = 'paid' JOIN books b ON b.id = e.book_id WHERE e.customer_id = ? AND o.customer_id = ? ORDER BY e.created_at DESC")
    .bind(customer.id, customer.id).all();
  return json({ books: result.results });
}
async function customerPdf(bookId, customer, env) {
  if (!env.EBOOKS_BUCKET) return json({ error: "Storan e-buku belum tersedia." }, 503);
  const entitlement = await env.DB.prepare("SELECT b.private_ebook_key, b.title FROM commerce_entitlements e JOIN commerce_orders o ON o.id=e.order_id AND o.status='paid' JOIN books b ON b.id=e.book_id WHERE e.customer_id=? AND o.customer_id=? AND b.id=? LIMIT 1")
    .bind(customer.id, customer.id, bookId).first();
  if (!entitlement) return json({ error: "Akses buku tidak tersedia untuk akaun ini." }, 404);
  if (!entitlement.private_ebook_key) return json({ error: "Fail buku belum tersedia." }, 404);
  const object = await env.EBOOKS_BUCKET.get(entitlement.private_ebook_key);
  if (!object) return json({ error: "Fail buku tidak ditemui." }, 404);
  const safeName = String(entitlement.title || "ILMU365").normalize("NFKD").replace(/[^a-zA-Z0-9 -]/g, "").trim().replace(/\s+/g, "-").slice(0, 80) || "ILMU365";
  return new Response(object.body, { status: 200, headers: { "content-type": "application/pdf", "content-disposition": 'inline; filename="' + safeName + '.pdf"', "cache-control": "private, no-store, max-age=0", "pragma": "no-cache", "x-content-type-options": "nosniff" } });
}

async function adminReadiness(env) {
  const booksResult = await env.DB.prepare("SELECT id, title, author, status, price_set, rights_confirmed, editorial_approved, updated_at FROM books ORDER BY updated_at DESC LIMIT 200").all();
  const items = [];
  for (const book of booksResult.results) {
    const sources = await env.DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN verification_status = 'verified' THEN 1 ELSE 0 END) AS verified FROM editorial_sources WHERE book_id = ?").bind(book.id).first();
    const version = await env.DB.prepare("SELECT version_number, qc_status, page_count FROM ebook_versions WHERE book_id = ? AND is_active = 1").bind(book.id).first();
    const checks = [
      { key: "rights", label: "Hak cipta", passed: Number(book.rights_confirmed) === 1 },
      { key: "sources", label: "Sumber disahkan", passed: Number(sources?.verified || 0) > 0, detail: Number(sources?.verified || 0) + "/" + Number(sources?.total || 0) + " sumber" },
      { key: "qc", label: "QC manuskrip", passed: version?.qc_status === "passed", detail: version ? "Versi " + version.version_number + " · " + version.qc_status : "Tiada versi aktif" },
      { key: "editorial", label: "Kelulusan editorial", passed: Number(book.editorial_approved) === 1 },
      { key: "price", label: "Harga ditetapkan", passed: Number(book.price_set) === 1 }
    ];
    const ready = checks.every(check => check.passed);
    items.push({ ...book, checks, ready, blockers: checks.filter(check => !check.passed).map(check => check.label) });
  }
  const readyCount = items.filter(item => item.ready).length;
  return json({
    items,
    summary: {
      total: items.length,
      ready: readyCount,
      blocked: items.length - readyCount,
      by_status: {
        draft: items.filter(item => item.status === "draft").length,
        review: items.filter(item => item.status === "review").length,
        approved: items.filter(item => item.status === "approved").length,
        published: items.filter(item => item.status === "published").length,
        archived: items.filter(item => item.status === "archived").length
      }
    }
  });
}

async function adminBooks(request, url, env, actor) {
  if (request.method === "GET") {
    const status = url.searchParams.get("status");
    const valid = ["draft", "review", "approved", "published", "archived"];
    if (status && !valid.includes(status)) return json({ error: "Penapis status tidak sah." }, 400);
    const sql = "SELECT b.*, c.name AS category FROM books b JOIN categories c ON c.slug = b.category_slug" + (status ? " WHERE b.status = ?" : "") + " ORDER BY b.updated_at DESC LIMIT 200";
    const result = status ? await env.DB.prepare(sql).bind(status).all() : await env.DB.prepare(sql).all();
    return json({ books: result.results });
  }
  if (request.method === "POST") {
    const body = await readJson(request);
    if (!body.ok) return json({ error: body.error }, body.status);
    const validated = validateBookInput(body.value);
    if (!validated.ok) return json({ error: validated.error }, 400);
    const book = validated.value;
    const status = book.status || "draft";
    if (status !== "draft") return json({ error: "Buku baharu mesti bermula sebagai draf. Gunakan aliran semakan untuk penerbitan." }, 422);
    const category = await env.DB.prepare("SELECT slug FROM categories WHERE slug = ? AND is_active = 1").bind(book.category_slug).first();
    if (!category) return json({ error: "Kategori tidak ditemui." }, 422);
    const id = crypto.randomUUID();
    const slug = slugify(book.title) + "-" + id.slice(0, 8);
    const publishedAt = status === "published" ? new Date().toISOString() : null;
    try {
      await env.DB.prepare("INSERT INTO books (id, slug, title, author, category_slug, description, price_minor, price_set, royalty_rate_bps, is_featured, cover_path, sample_path, status, rights_confirmed, editorial_approved, editorial_notes, created_by, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, slug, book.title, book.author, book.category_slug, book.description || "", book.price_minor ?? 0, book.price_set ?? 0, book.royalty_rate_bps ?? 7000, book.is_featured || 0, book.cover_path ?? null, book.sample_path ?? null, status, book.rights_confirmed || 0, book.editorial_approved || 0, book.editorial_notes || "", actor, publishedAt).run();
    } catch {
      return json({ error: "Buku tidak dapat disimpan. Semak data dan cuba lagi." }, 409);
    }
    await audit(env, actor, "book.created", "book", id, { status });
    return json({ id, slug, status }, 201);
  }
  return json({ error: "Kaedah tidak dibenarkan." }, 405, { allow: "GET, POST" });
}
async function adminBookSources(request, bookId, sourceId, env, actor) {
  const book = await env.DB.prepare("SELECT id FROM books WHERE id = ?").bind(bookId).first();
  if (!book) return json({ error: "Buku tidak ditemui." }, 404);
  if (!sourceId && request.method === "GET") {
    const { results } = await env.DB.prepare("SELECT id, book_id, source_type, title, publisher, source_url, published_date, accessed_at, verification_status, verification_notes, added_by, created_at, updated_at FROM editorial_sources WHERE book_id = ? ORDER BY created_at DESC").bind(bookId).all();
    return json({ sources: results });
  }
  if (!sourceId && request.method === "POST") {
    const body = await readJson(request);
    if (!body.ok) return json({ error: body.error }, body.status);
    const validated = validateEditorialSource(body.value);
    if (!validated.ok) return json({ error: validated.error }, 400);
    const source = validated.value;
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await env.DB.prepare("INSERT INTO editorial_sources (id, book_id, source_type, title, publisher, source_url, published_date, accessed_at, verification_status, verification_notes, added_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, bookId, source.source_type, source.title, source.publisher || "", source.source_url, source.published_date || null, now, source.verification_status || "pending", source.verification_notes || "", actor, now, now).run();
    await audit(env, actor, "editorial_source.created", "editorial_source", id, { bookId, source_type: source.source_type, verification_status: source.verification_status || "pending" });
    return json({ id, book_id: bookId, created: true, verification_status: source.verification_status || "pending" }, 201);
  }
  if (sourceId && request.method === "PUT") {
    const body = await readJson(request);
    if (!body.ok) return json({ error: body.error }, body.status);
    const validated = validateEditorialSource(body.value, { partial: true });
    if (!validated.ok) return json({ error: validated.error }, 400);
    const existing = await env.DB.prepare("SELECT id FROM editorial_sources WHERE id = ? AND book_id = ?").bind(sourceId, bookId).first();
    if (!existing) return json({ error: "Rekod sumber tidak ditemui." }, 404);
    const fields = Object.keys(validated.value);
    if (!fields.length) return json({ error: "Tiada perubahan untuk disimpan." }, 400);
    const values = fields.map((field) => validated.value[field]);
    fields.push("updated_at"); values.push(new Date().toISOString());
    await env.DB.prepare("UPDATE editorial_sources SET " + fields.map((field) => field + " = ?").join(", ") + " WHERE id = ? AND book_id = ?").bind(...values, sourceId, bookId).run();
    await audit(env, actor, "editorial_source.updated", "editorial_source", sourceId, { bookId, fields });
    return json({ id: sourceId, updated: true });
  }
  return json({ error: "Kaedah tidak dibenarkan." }, 405, { allow: sourceId ? "PUT" : "GET, POST" });
}

async function adminBookById(request, id, env, actor) {
  if (request.method === "PUT") {
    const body = await readJson(request);
    if (!body.ok) return json({ error: body.error }, body.status);
    const validated = validateBookInput(body.value, { partial: true });
    if (!validated.ok) return json({ error: validated.error }, 400);
    const existing = await env.DB.prepare("SELECT * FROM books WHERE id = ?").bind(id).first();
    if (!existing) return json({ error: "Buku tidak ditemui." }, 404);
    const book = { ...existing, ...validated.value };
    const godModeOverride = validated.value.god_mode_override === true;
    if (godModeOverride) {
      // God Mode is the owner's final publication approval, not a temporary gate bypass.
      validated.value.rights_confirmed = 1;
      validated.value.editorial_approved = 1;
      book.rights_confirmed = 1;
      book.editorial_approved = 1;
    }
    if (!godModeOverride && !canTransitionStatus(existing.status, book.status, book)) {
      return json({ error: "Peralihan status tidak dibenarkan. Aliran: draf → semakan → diluluskan → diterbitkan → arkib. Kelulusan hak cipta dan editorial diperlukan sebelum penerbitan." }, 422);
    }
    if ((validated.value.status === "approved" || validated.value.status === "published") && !godModeOverride) {
      const activeVersion = await env.DB.prepare("SELECT qc_status FROM ebook_versions WHERE book_id = ? AND is_active = 1").bind(id).first();
      if (!activeVersion || activeVersion.qc_status !== "passed") {
        return json({ error: "Pengesahan manuskrip belum lulus. Muat naik PDF yang lulus pemeriksaan integriti sebelum meluluskan atau menerbitkan buku.", manuscript_qc: activeVersion?.qc_status || "not_checked" }, 422);
      }
      const verifiedSources = await env.DB.prepare("SELECT COUNT(*) AS total FROM editorial_sources WHERE book_id = ? AND verification_status = 'verified'").bind(id).first();
      if (Number(verifiedSources?.total || 0) < 1) return json({ error: "Sekurang-kurangnya satu sumber editorial yang telah disahkan diperlukan sebelum kelulusan atau penerbitan." }, 422);
      if (Number(book.price_set) !== 1) return json({ error: "Harga mesti ditetapkan secara jelas, termasuk RM0 untuk buku percuma." }, 422);
    }
    if (validated.value.category_slug) {
      const category = await env.DB.prepare("SELECT slug FROM categories WHERE slug = ? AND is_active = 1").bind(validated.value.category_slug).first();
      if (!category) return json({ error: "Kategori tidak ditemui." }, 422);
    }
    const fields = ["title", "author", "category_slug", "description", "price_minor", "price_set", "is_featured", "status", "rights_confirmed", "editorial_approved", "editorial_notes", "cover_path", "sample_path", "royalty_rate_bps"];
    const assignments = fields.filter((field) => Object.hasOwn(validated.value, field));
    const values = assignments.map((field) => validated.value[field]);
    if (validated.value.status === "published" && !existing.published_at) { assignments.push("published_at"); values.push(new Date().toISOString()); }
    assignments.push("updated_at"); values.push(new Date().toISOString());
    if (assignments.length > 1) {
      await env.DB.prepare("UPDATE books SET " + assignments.map((field) => field + " = ?").join(", ") + " WHERE id = ?").bind(...values, id).run();
    }
    if (godModeOverride) {
      const [activeVersion, verifiedSources] = await Promise.all([
        env.DB.prepare("SELECT version_number, qc_status FROM ebook_versions WHERE book_id = ? AND is_active = 1").bind(id).first(),
        env.DB.prepare("SELECT COUNT(*) AS total FROM editorial_sources WHERE book_id = ? AND verification_status = 'verified'").bind(id).first()
      ]);
      await audit(env, actor, "book.god_mode_override", "book", id, {
        from_status: existing.status, to_status: book.status, reason: validated.value.override_reason,
        bypassed_checks: { rights_confirmed: Number(book.rights_confirmed) === 1, editorial_approved: Number(book.editorial_approved) === 1, price_set: Number(book.price_set) === 1, active_manuscript_qc: activeVersion?.qc_status || "not_checked", verified_sources: Number(verifiedSources?.total || 0) }
      });
    } else {
      await audit(env, actor, "book.updated", "book", id, { fields: assignments });
    }
    if (existing.author_profile_id) {
      const statusChanged = Object.hasOwn(validated.value,"status") && validated.value.status !== existing.status;
      const notesChanged = Object.hasOwn(validated.value,"editorial_notes") && String(validated.value.editorial_notes || "") !== String(existing.editorial_notes || "");
      let notificationType = "";
      if (book.status === "published" && existing.status !== "published") notificationType = "book_published";
      else if (book.status === "approved" && existing.status !== "approved") notificationType = "book_approved";
      else if (notesChanged && String(book.editorial_notes || "").trim()) notificationType = "correction_requested";
      if (notificationType) {
        await queueAuthorWorkflowNotification(env,{profileId:existing.author_profile_id,bookId:id,type:notificationType,note:book.editorial_notes || "",dedupeKey:notificationType+":"+id+":"+new Date().toISOString()});
      }
    }
    return json({ id, updated: true });
  }
  if (request.method === "DELETE") {
    const existing = await env.DB.prepare("SELECT id, status FROM books WHERE id = ?").bind(id).first();
    if (!existing) return json({ error: "Buku tidak ditemui." }, 404);
    if (existing.status === "published") return json({ error: "Buku terbit tidak boleh dipadam terus. Arkibkan buku untuk mengekalkan rekod." }, 409);
    await env.DB.prepare("DELETE FROM books WHERE id = ?").bind(id).run();
    await audit(env, actor, "book.deleted", "book", id);
    return json({ id, deleted: true });
  }
  return json({ error: "Kaedah tidak dibenarkan." }, 405, { allow: "PUT, DELETE" });
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (cors === null) return json({ error: "Origin tidak dibenarkan." }, 403);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors || {} });
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    const headers = cors || {};
    try {
      if (path === "/author" && request.method === "GET") {
        return new Response(authorHtml, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers } });
      }
      if (path === "/admin" && request.method === "GET") {
        return new Response(adminHtml, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers } });
      }
      if (path.startsWith("/api/admin/auth/")) { const result = await adminAuthRoute(request, url, env); if (result) return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } }); }
      if (path.startsWith("/api/customer/auth/")) { const result = await customerAuthRoute(request, url, env); if (result) return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } }); const socialResult = await socialAuthRoute(request, url, env); if (socialResult) { const socialHeaders = new Headers(socialResult.headers); for (const [key, value] of Object.entries(headers)) socialHeaders.set(key, value); return new Response(socialResult.body, { status: socialResult.status, headers: socialHeaders }); } }
      if (path.startsWith("/api/author/")) {
        const result = await authorRoute(request, url, env);
        return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
      }
      const shareMatch = path.match(/^\/b\/([a-z0-9-]{1,180})$/i);
      if (shareMatch && request.method === "GET") return publicBookShare(shareMatch[1], url, env);
      const publicShareImageMatch = path.match(/^\/api\/books\/([a-f0-9-]{36})\/share-image$/i);
      if (publicShareImageMatch && request.method === "GET") return publicBookShareImage(publicShareImageMatch[1], env);
      const publicCoverMatch = path.match(/^\/api\/books\/([a-f0-9-]{36})\/cover$/i);
      if (publicCoverMatch && request.method === "GET") {
        const result = await publicBookCover(publicCoverMatch[1], env, url);
        return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
      }
      if (path.startsWith("/api/customer/")) {
        const customer = await authenticateCustomer(request, env);
        if (!customer) return json({ error: "Log masuk pelanggan diperlukan." }, 401, headers);
        if (path === "/api/customer/library" && request.method === "GET") {
          const result = await customerLibrary(customer, env);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        const pdfMatch = path.match(/^\/api\/customer\/books\/([a-z0-9-]{1,80})\/pdf$/i);
        if (pdfMatch && request.method === "GET") {
          const result = await customerPdf(pdfMatch[1], customer, env);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
      }
      if (path.startsWith("/api/payments/")) { const result = await paymentRoute(request, url, env); if (result) return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } }); }
      if (path === "/api/health" && request.method === "GET") {
        const db = await env.DB.prepare("SELECT 1 AS ok").first();
        return json({ status: "ok", database: db?.ok === 1 ? "connected" : "unavailable", private_storage: env.EBOOKS_BUCKET ? "configured" : "unavailable" }, 200, headers);
      }
      if (path === "/api/categories" && request.method === "GET") {
        const result = await publicCategories(env);
        return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
      }
      if (path === "/api/books" && request.method === "GET") {
        const result = await publicBooks(url, env);
        return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
      }
      if (path.startsWith("/api/admin/")) {
        const identity = await authenticateAdmin(request, env);
        if (!identity) return json({ error: "Pengesahan pentadbir diperlukan." }, 401, headers);
        if (identity.role !== "super_admin") return json({ error: "Peranan ini belum diberi kebenaran untuk operasi pentadbiran." }, 403, headers);
        if (path === "/api/admin/payments/mode" && request.method === "GET") {
          const result = await getPaymentModeSettings(env);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        if (path === "/api/admin/payments/mode" && request.method === "PUT") {
          const result = await updatePaymentModeSettings(request, env, identity.email);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        if (path === "/api/admin/payments/gateway-check" && request.method === "GET") {
          const result = await checkToyyibPayGateway(env);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        if (path === "/api/admin/orders" && request.method === "GET") {
          const result = await adminCommerceOrders(url, env);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        const settleOrderMatch = path.match(/^\/api\/admin\/orders\/([a-f0-9]{24})\/settle$/i);
        if (settleOrderMatch && request.method === "POST") {
          const result = await settleAdminPaymentOrder(settleOrderMatch[1], env);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        const reconcileOrderMatch = path.match(/^\/api\/admin\/orders\/([a-f0-9]{24})\/reconcile$/i);
        if (reconcileOrderMatch && request.method === "GET") {
          try {
            const result = await reconcilePaymentOrder(reconcileOrderMatch[1], env);
            return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
          } catch (error) {
            console.error("ILMU365 admin payment reconciliation failed", error);
            return json({ error: "Semakan ToyyibPay tidak berjaya. Cuba semula." }, 502, headers);
          }
        }
        if (path === "/api/admin/readiness" && request.method === "GET") {
          const result = await adminReadiness(env);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        if (path === "/api/admin/audit" && request.method === "GET") {
          const result = await adminAudit(url, env);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        const sourceMatch = path.match(/^\/api\/admin\/books\/([a-f0-9-]{36})\/sources(?:\/([a-f0-9-]{36}))?$/i);
        if (sourceMatch) {
          const result = await adminBookSources(request, sourceMatch[1], sourceMatch[2] || null, env, identity.email);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        const versionRestoreMatch = path.match(/^\/api\/admin\/books\/([a-f0-9-]{32,36})\/versions\/([a-f0-9-]{32,36})\/restore$/i);
        if (versionRestoreMatch && request.method === "POST") {
          const result = await restoreEbookVersion(versionRestoreMatch[1], versionRestoreMatch[2], env, identity.email);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        const versionsMatch = path.match(/^\/api\/admin\/books\/([a-f0-9-]{36})\/versions$/i);
        if (versionsMatch && request.method === "PUT") {
          const result = await uploadPrivateEbook(request, versionsMatch[1], env, identity.email, true);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        if (versionsMatch && request.method === "GET") {
          const result = await listEbookVersions(versionsMatch[1], env);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        const coverMatch = path.match(/^\/api\/admin\/books\/([a-f0-9-]{36})\/cover$/i);
        if (coverMatch) {
          const result = await uploadPrivateCover(request, coverMatch[1], env, identity.email);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        const ebookMatch = path.match(/^\/api\/admin\/books\/([a-f0-9-]{36})\/ebook$/i);
        if (ebookMatch) {
          const result = await uploadPrivateEbook(request, ebookMatch[1], env, identity.email);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        if (path === "/api/admin/books") {
          const result = await adminBooks(request, url, env, identity.email);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        if (path === "/api/admin/authors" && request.method === "GET") {
          const result = await env.DB.prepare(
            "SELECT ap.id,ap.email,ap.display_name,ap.bio,ap.status,ap.created_at,ap.updated_at," +
            "COALESCE((SELECT SUM(re.royalty_amount_minor) FROM author_royalty_entries re JOIN commerce_orders o ON o.id=re.order_id AND o.status='paid' WHERE re.author_profile_id=ap.id),0) AS royalty_earned_minor," +
            "COALESCE((SELECT SUM(p.amount_minor) FROM author_payouts p WHERE p.author_profile_id=ap.id),0) AS royalty_paid_minor " +
            "FROM author_profiles ap ORDER BY CASE ap.status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 ELSE 2 END, ap.display_name COLLATE NOCASE"
          ).all();
          return json({ authors: result.results || [] }, 200, headers);
        }
        const authorPayoutMatch = path.match(/^\/api\/admin\/authors\/([a-f0-9-]{36})\/payouts$/i);
        if (authorPayoutMatch && request.method === "POST") {
          const result = await adminAuthorPayoutRoute(request, authorPayoutMatch[1], env, identity.email);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
        const authorStatusMatch = path.match(/^\/api\/admin\/authors\/([a-f0-9-]{36})\/status$/i);
        if (authorStatusMatch && request.method === "PUT") {
          const body = await readJson(request);
          if (!body.ok) return json({ error: body.error }, body.status, headers);
          const status = String(body.value.status || "");
          if (!["active", "rejected", "suspended"].includes(status)) return json({ error: "Status penulis tidak sah." }, 422, headers);
          const profile = await env.DB.prepare("SELECT id,status,display_name,email FROM author_profiles WHERE id=?").bind(authorStatusMatch[1]).first();
          if (!profile) return json({ error: "Profil penulis tidak ditemui." }, 404, headers);
          await env.DB.prepare("UPDATE author_profiles SET status=?,updated_at=? WHERE id=?").bind(status, new Date().toISOString(), profile.id).run();
          await audit(env, identity.email, "author.status_changed", "author_profile", profile.id, { from_status: profile.status, to_status: status });
          if (status !== profile.status) {
            const type = status === "active" ? "profile_approved" : status === "rejected" ? "profile_rejected" : "profile_suspended";
            await queueAuthorWorkflowNotification(env,{profileId:profile.id,type,note:String(body.value.note || "").slice(0,5000),dedupeKey:type+":"+profile.id+":"+new Date().toISOString()});
          }
          return json({ id: profile.id, status, updated: true }, 200, headers);
        }
        const authorAssignmentMatch = path.match(/^\/api\/admin\/books\/([a-f0-9-]{36})\/author$/i);
        if (authorAssignmentMatch && request.method === "PUT") {
          const book = await env.DB.prepare("SELECT id,title FROM books WHERE id=?").bind(authorAssignmentMatch[1]).first();
          if (!book) return json({ error: "Buku tidak ditemui." }, 404, headers);
          const body = await readJson(request);
          if (!body.ok) return json({ error: body.error }, body.status, headers);
          const authorProfileId = body.value.author_profile_id === null || body.value.author_profile_id === "" ? null : String(body.value.author_profile_id);
          if (authorProfileId) {
            const profile = await env.DB.prepare("SELECT id,display_name,email,status FROM author_profiles WHERE id=?").bind(authorProfileId).first();
            if (!profile) return json({ error: "Profil penulis tidak ditemui." }, 404, headers);
            if (profile.status !== "active") return json({ error: "Buku hanya boleh diberikan kepada profil penulis yang aktif." }, 422, headers);
          }
          await env.DB.prepare("UPDATE books SET author_profile_id=?,updated_at=? WHERE id=?")
            .bind(authorProfileId, new Date().toISOString(), book.id).run();
          await audit(env, identity.email, authorProfileId ? "book.author_assigned" : "book.author_unassigned", "book", book.id, { author_profile_id: authorProfileId });
          return json({ id: book.id, author_profile_id: authorProfileId, assigned: Boolean(authorProfileId) }, 200, headers);
        }
        const match = path.match(/^\/api\/admin\/books\/([a-f0-9-]{36})$/i);
        if (match) {
          const result = await adminBookById(request, match[1], env, identity.email);
          return new Response(result.body, { status: result.status, headers: { ...Object.fromEntries(result.headers), ...headers } });
        }
      }
      return json({ error: "Endpoint tidak ditemui." }, 404, headers);
    } catch (error) {
      console.error("ILMU365 API error", error);
      return json({ error: "Ralat dalaman. Sila cuba lagi." }, 500, headers);
    }
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(Promise.all([deliverPendingOrderNotifications(env, 25),deliverPendingAuthorNotifications(env,25)]).catch(error => {
      console.error("ILMU365 scheduled email outbox delivery failed", error?.message || "unknown");
    }));
  }
};
