import { authenticateAdmin } from "./auth.js";
import { authenticateCustomer } from "./customer-auth.js";
import { validatePdfUpload, inspectPdfQuality, validateCoverUpload, MAX_EBOOK_BYTES, MAX_COVER_BYTES } from "./private-files.js";
import { queueAuthorWorkflowNotification } from "./transactional-email.js";

const reply = (data, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
const nowIso = () => new Date().toISOString();

async function identity(request, env) {
  const admin = await authenticateAdmin(request, env);
  if (admin) return { kind: "admin", id: admin.id, email: admin.email, name: admin.display_name };
  const customer = await authenticateCustomer(request, env);
  if (customer) return { kind: "customer", id: customer.id, email: customer.email, name: customer.display_name };
  return null;
}
async function getProfile(user, env) {
  const ownerColumn = user.kind === "admin" ? "admin_user_id" : "customer_id";
  return env.DB.prepare(
    "SELECT id,email,display_name,bio,status,created_at,updated_at FROM author_profiles WHERE " + ownerColumn + "=?"
  ).bind(user.id).first();
}
async function assignedBook(profile, bookId, env) {
  return env.DB.prepare(
    "SELECT id,title,status,cover_path,private_ebook_key FROM books WHERE id=? AND author_profile_id=?"
  ).bind(bookId, profile.id).first();
}
async function authorBooks(profile, env, origin) {
  const result = await env.DB.prepare(
    "SELECT b.id,b.slug,b.title,COALESCE(ap.display_name,b.author) AS author,b.category_slug,c.name AS category,b.description,b.status,b.price_minor,b.price_set,b.currency,b.cover_path,b.published_at,b.updated_at,b.royalty_rate_bps," +
    "(SELECT COALESCE(SUM(oi.quantity),0) FROM commerce_order_items oi JOIN commerce_orders o ON o.id=oi.order_id AND o.status='paid' WHERE oi.book_id=b.id) AS sales_count," +
    "(SELECT COALESCE(SUM(oi.unit_price_minor*oi.quantity),0) FROM commerce_order_items oi JOIN commerce_orders o ON o.id=oi.order_id AND o.status='paid' WHERE oi.book_id=b.id) AS gross_sales_minor," +
    "(SELECT COALESCE(SUM(re.royalty_amount_minor),0) FROM author_royalty_entries re JOIN commerce_orders ro ON ro.id=re.order_id AND ro.status='paid' WHERE re.book_id=b.id AND re.author_profile_id=?) AS royalty_earned_minor " +
    "FROM books b LEFT JOIN categories c ON c.slug=b.category_slug LEFT JOIN author_profiles ap ON ap.id=b.author_profile_id WHERE b.author_profile_id=? ORDER BY b.updated_at DESC LIMIT 200"
  ).bind(profile.id, profile.id).all();
  return (result.results || []).map(book => {
    const { cover_path, ...safe } = book;
    return { ...safe, cover_url: cover_path ? origin + "/api/books/" + encodeURIComponent(book.id) + "/cover?v=" + encodeURIComponent(book.updated_at || "") : null };
  });
}
async function authorFinance(profile, env) {
  const [summary, sales, royalties, payouts] = await Promise.all([
    env.DB.prepare(
      "SELECT COUNT(DISTINCT oi.id) AS sale_lines,COALESCE(SUM(oi.quantity),0) AS units_sold,COALESCE(SUM(oi.unit_price_minor*oi.quantity),0) AS gross_sales_minor " +
      "FROM commerce_order_items oi JOIN books b ON b.id=oi.book_id JOIN commerce_orders o ON o.id=oi.order_id AND o.status='paid' WHERE b.author_profile_id=?"
    ).bind(profile.id).first(),
    env.DB.prepare(
      "SELECT o.id AS order_id,o.paid_at,oi.title_snapshot,oi.quantity,oi.unit_price_minor,o.payment_reference " +
      "FROM commerce_order_items oi JOIN books b ON b.id=oi.book_id JOIN commerce_orders o ON o.id=oi.order_id AND o.status='paid' " +
      "WHERE b.author_profile_id=? ORDER BY COALESCE(o.paid_at,o.created_at) DESC LIMIT 100"
    ).bind(profile.id).all(),
    env.DB.prepare(
      "SELECT re.id,re.order_id,re.book_id,re.title_snapshot,re.quantity,re.gross_amount_minor,re.royalty_rate_bps,re.royalty_amount_minor,re.created_at " +
      "FROM author_royalty_entries re JOIN commerce_orders o ON o.id=re.order_id AND o.status='paid' " +
      "WHERE re.author_profile_id=? ORDER BY re.created_at DESC LIMIT 200"
    ).bind(profile.id).all(),
    env.DB.prepare(
      "SELECT id,amount_minor,currency,payment_method,payment_reference,note,paid_at,created_at,created_by " +
      "FROM author_payouts WHERE author_profile_id=? ORDER BY paid_at DESC,created_at DESC LIMIT 100"
    ).bind(profile.id).all()
  ]);
  const accrued = Number((await env.DB.prepare(
    "SELECT COALESCE(SUM(re.royalty_amount_minor),0) AS total FROM author_royalty_entries re JOIN commerce_orders o ON o.id=re.order_id AND o.status='paid' WHERE re.author_profile_id=?"
  ).bind(profile.id).first())?.total || 0);
  const paid = Number((await env.DB.prepare(
    "SELECT COALESCE(SUM(amount_minor),0) AS total FROM author_payouts WHERE author_profile_id=?"
  ).bind(profile.id).first())?.total || 0);
  return {
    summary: {
      sale_lines: Number(summary?.sale_lines || 0),
      units_sold: Number(summary?.units_sold || 0),
      gross_sales_minor: Number(summary?.gross_sales_minor || 0),
      royalty_earned_minor: accrued,
      royalty_paid_minor: paid,
      royalty_balance_minor: Math.max(0, accrued - paid)
    },
    sales: sales.results || [],
    royalties: royalties.results || [],
    payouts: payouts.results || []
  };
}
async function authorDashboard(profile, env, origin) {
  const books = await authorBooks(profile, env, origin);
  const emptyFinance = { summary: { sale_lines: 0, units_sold: 0, gross_sales_minor: 0, royalty_earned_minor: 0, royalty_paid_minor: 0, royalty_balance_minor: 0 }, sales: [], royalties: [], payouts: [] };
  const finance = profile.status === "active" ? await authorFinance(profile, env) : emptyFinance;
  return { profile, books, finance };
}
async function auditAuthor(env, email, action, bookId, details = {}) {
  await env.DB.prepare(
    "INSERT INTO admin_audit(id,actor_email,action,resource_type,resource_id,details_json) VALUES(?,?,?,?,?,?)"
  ).bind(crypto.randomUUID(), email, action, "book", bookId, JSON.stringify(details)).run();
}
async function uploadAuthorCover(request, profile, book, env, user) {
  if (book.status !== "draft" && book.status !== "review") return reply({ error: "Cover hanya boleh dikemas kini semasa buku berada dalam Draf atau Semakan. Hubungi Admin untuk perubahan buku terbit." }, 409);
  if (!env.EBOOKS_BUCKET) return reply({ error: "Storan cover belum tersedia." }, 503);
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_COVER_BYTES) return reply({ error: "Imej cover melebihi had 8 MB." }, 413);
  const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const bytes = new Uint8Array(await request.arrayBuffer());
  const validation = validateCoverUpload(bytes, contentType);
  if (!validation.ok) return reply({ error: validation.error }, validation.status);
  const key = "covers/" + book.id + "/" + crypto.randomUUID() + "." + validation.extension;
  await env.EBOOKS_BUCKET.put(key, bytes, {
    httpMetadata: { contentType: validation.contentType, cacheControl: "public, max-age=300" },
    customMetadata: { bookId: book.id, uploadedBy: user.email, assetType: "cover" }
  });
  const updated = nowIso();
  try {
    await env.DB.prepare("UPDATE books SET cover_path=?,updated_at=? WHERE id=? AND author_profile_id=?")
      .bind(key, updated, book.id, profile.id).run();
  } catch (error) {
    try { await env.EBOOKS_BUCKET.delete(key); } catch {}
    throw error;
  }
  if (book.cover_path && book.cover_path.startsWith("covers/") && book.cover_path !== key) {
    try { await env.EBOOKS_BUCKET.delete(book.cover_path); } catch (error) { console.error("Author cover cleanup failed", error); }
  }
  await auditAuthor(env, user.email, "author.book_cover_uploaded", book.id, { bytes: bytes.byteLength, content_type: validation.contentType });
  return reply({ id: book.id, uploaded: true, cover_url: "/api/books/" + book.id + "/cover?v=" + encodeURIComponent(updated) }, 201);
}
async function uploadAuthorManuscript(request, profile, book, env, user) {
  if (book.status !== "draft" && book.status !== "review") return reply({ error: "Manuskrip buku yang telah diluluskan atau diterbitkan tidak boleh diganti dari dashboard penulis. Hantar permintaan kepada Admin." }, 409);
  if (!env.EBOOKS_BUCKET) return reply({ error: "Storan manuskrip belum tersedia." }, 503);
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_EBOOK_BYTES) return reply({ error: "Fail melebihi had 25 MB." }, 413);
  const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/pdf") return reply({ error: "Hanya fail PDF dibenarkan." }, 415);
  const bytes = new Uint8Array(await request.arrayBuffer());
  const validation = validatePdfUpload(bytes);
  if (!validation.ok) return reply({ error: validation.error }, validation.status);
  const quality = inspectPdfQuality(bytes);
  const latest = await env.DB.prepare("SELECT COALESCE(MAX(version_number),0) AS latest FROM ebook_versions WHERE book_id=?").bind(book.id).first();
  const versionNumber = Number(latest?.latest || 0) + 1;
  const key = "books/" + book.id + "/" + crypto.randomUUID() + ".pdf";
  const versionId = crypto.randomUUID();
  const uploadedAt = nowIso();
  await env.EBOOKS_BUCKET.put(key, bytes, {
    httpMetadata: { contentType: "application/pdf", cacheControl: "private, no-store" },
    customMetadata: { bookId: book.id, uploadedBy: user.email, versionNumber: String(versionNumber) }
  });
  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE ebook_versions SET is_active=0 WHERE book_id=?").bind(book.id),
      env.DB.prepare("INSERT INTO ebook_versions(id,book_id,version_number,object_key,file_size,uploaded_by,uploaded_at,is_active,qc_status,qc_report_json,page_count) VALUES(?,?,?,?,?,?,?,1,?,?,?)")
        .bind(versionId, book.id, versionNumber, key, bytes.byteLength, user.email, uploadedAt, quality.status, JSON.stringify(quality), quality.page_count),
      env.DB.prepare("UPDATE books SET private_ebook_key=?,ebook_uploaded_at=?,status='review',updated_at=? WHERE id=? AND author_profile_id=?")
        .bind(key, uploadedAt, uploadedAt, book.id, profile.id)
    ]);
  } catch (error) {
    try { await env.EBOOKS_BUCKET.delete(key); } catch {}
    throw error;
  }
  await auditAuthor(env, user.email, "author.manuscript_uploaded", book.id, { version_id: versionId, version_number: versionNumber, bytes: bytes.byteLength, qc_status: quality.status, page_count: quality.page_count });
  await queueAuthorWorkflowNotification(env,{profileId:profile.id,bookId:book.id,type:"book_submitted",dedupeKey:"book_submitted:"+book.id+":"+versionId});
  return reply({ id: book.id, uploaded: true, version_id: versionId, version_number: versionNumber, quality, status: "review" }, 201);
}

export async function authorRoute(request, url, env) {
  const user = await identity(request, env);
  if (!user) return reply({ error: "Log masuk diperlukan untuk mengakses dashboard penulis." }, 401);
  const profile = await getProfile(user, env);

  if (url.pathname === "/api/author/profile" && request.method === "GET") {
    return reply({ profile: profile || null, can_apply: !profile });
  }
  if (url.pathname === "/api/author/profile" && request.method === "POST") {
    if (profile) return reply({ error: "Profil penulis telah wujud." }, 409);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ error: "Maklumat profil tidak sah." }, 400);
    const displayName = String(body.display_name || "").trim();
    const bio = String(body.bio || "").trim();
    if (displayName.length < 2 || displayName.length > 120 || bio.length > 2000)
      return reply({ error: "Nama pena mesti 2–120 aksara dan bio maksimum 2,000 aksara." }, 400);
    const id = crypto.randomUUID();
    const status = user.kind === "admin" ? "active" : "pending";
    try {
      await env.DB.prepare(
        "INSERT INTO author_profiles(id,customer_id,admin_user_id,email,display_name,bio,status) VALUES(?,?,?,?,?,?,?)"
      ).bind(id, user.kind === "customer" ? user.id : null, user.kind === "admin" ? user.id : null, user.email, displayName, bio, status).run();
    } catch {
      return reply({ error: "Profil penulis untuk akaun ini atau e-mel ini telah wujud." }, 409);
    }
    if (status === "pending") await queueAuthorWorkflowNotification(env,{profileId:id,type:"profile_pending",dedupeKey:"profile_pending:"+id});
    return reply({ profile: { id, email: user.email, display_name: displayName, bio, status }, created: true }, 201);
  }
  if (url.pathname === "/api/author/profile" && request.method === "PUT") {
    if (!profile) return reply({ error: "Profil penulis belum wujud." }, 404);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ error: "Maklumat profil tidak sah." }, 400);
    const allowed = ["display_name", "bio"];
    const unknown = Object.keys(body).filter(key => !allowed.includes(key));
    if (unknown.length) return reply({ error: "Medan tidak dibenarkan: " + unknown.join(", ") }, 400);
    const displayName = Object.hasOwn(body, "display_name") ? String(body.display_name || "").trim() : profile.display_name;
    const bio = Object.hasOwn(body, "bio") ? String(body.bio || "").trim() : profile.bio;
    if (displayName.length < 2 || displayName.length > 120 || bio.length > 2000)
      return reply({ error: "Nama pena mesti 2–120 aksara dan bio maksimum 2,000 aksara." }, 400);
    await env.DB.prepare("UPDATE author_profiles SET display_name=?,bio=?,updated_at=? WHERE id=?")
      .bind(displayName, bio, nowIso(), profile.id).run();
    return reply({ updated: true, profile: { ...profile, display_name: displayName, bio, updated_at: nowIso() } });
  }
  if (url.pathname === "/api/author/dashboard" && request.method === "GET") {
    if (!profile) return reply({ error: "Profil penulis belum wujud. Hantar permohonan terlebih dahulu." }, 404);
    return reply(await authorDashboard(profile, env, url.origin));
  }
  if (url.pathname === "/api/author/books" && request.method === "GET") {
    if (!profile) return reply({ error: "Lengkapkan profil penulis terlebih dahulu." }, 409);
    if (profile.status === "rejected" || profile.status === "suspended") return reply({ error: "Akses penghantaran buku tidak tersedia untuk status profil ini." }, 403);
    return reply({ books: await authorBooks(profile, env, url.origin), profile_status: profile.status });
  }
  if (url.pathname === "/api/author/books" && request.method === "POST") {
    if (!profile) return reply({ error: "Lengkapkan profil penulis terlebih dahulu." }, 409);
    if (profile.status === "rejected" || profile.status === "suspended") return reply({ error: "Profil penulis tidak dibenarkan menghantar buku buat masa ini." }, 403);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ error: "Maklumat buku tidak sah." }, 400);
    const title = String(body.title || "").trim();
    const category = String(body.category_slug || "").trim();
    const description = String(body.description || "").trim();
    if (title.length < 2 || title.length > 240 || category.length < 1 || description.length > 5000)
      return reply({ error: "Tajuk mesti 2–240 aksara, kategori diperlukan dan sinopsis maksimum 5,000 aksara." }, 422);
    const validCategory = await env.DB.prepare("SELECT slug FROM categories WHERE slug=? AND is_active=1").bind(category).first();
    if (!validCategory) return reply({ error: "Kategori tidak ditemui atau tidak aktif." }, 422);
    const id = crypto.randomUUID(), slug = title.toLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,150) + "-" + id.slice(0,8);
    const created = nowIso();
    await env.DB.prepare("INSERT INTO books(id,slug,title,author,category_slug,description,price_minor,price_set,royalty_rate_bps,is_featured,status,rights_confirmed,editorial_approved,editorial_notes,created_by,author_profile_id,created_at,updated_at) VALUES(?,?,?,?,?,?,0,0,7000,0,'draft',0,0,'',?,?,?,?)")
      .bind(id,slug,title,profile.display_name,category,description,user.email,profile.id,created,created).run();
    await auditAuthor(env,user.email,"author.book_submission_created",id,{title,category_slug:category});
    return reply({id,slug,status:"draft",created:true},201);
  }
  const bookMatch = url.pathname.match(/^\/api\/author\/books\/([a-f0-9-]{36})(?:\/(versions|ebook|cover))?$/i);
  if (bookMatch) {
    if (!profile) return reply({ error: "Profil penulis belum wujud." }, 404);
    if (profile.status === "rejected" || profile.status === "suspended") return reply({ error: "Akses dashboard buku tidak tersedia untuk status profil ini." }, 403);
    const book = await assignedBook(profile, bookMatch[1], env);
    if (!book) return reply({ error: "Buku tidak ditemui atau bukan dalam tugasan anda." }, 404);
    const action = bookMatch[2] || "";
    if (action === "versions" && request.method === "GET") {
      const result = await env.DB.prepare("SELECT id,version_number,file_size,uploaded_by,uploaded_at,is_active,qc_status,qc_report_json,page_count FROM ebook_versions WHERE book_id=? ORDER BY version_number DESC")
        .bind(book.id).all();
      return reply({ versions: (result.results || []).map(item => {
        let report = {};
        try { report = JSON.parse(item.qc_report_json || "{}"); } catch {}
        const { qc_report_json, ...safe } = item;
        return { ...safe, qc_report: report };
      }) });
    }
    if (action === "ebook" && request.method === "PUT") return uploadAuthorManuscript(request, profile, book, env, user);
    if (action === "cover" && request.method === "PUT") return uploadAuthorCover(request, profile, book, env, user);
  }
  return reply({ error: "Endpoint penulis tidak ditemui." }, 404);
}

export async function adminAuthorPayoutRoute(request, profileId, env, actor) {
  if (request.method !== "POST") return reply({ error: "Kaedah tidak dibenarkan." }, 405);
  const profile = await env.DB.prepare("SELECT id,display_name,status FROM author_profiles WHERE id=?").bind(profileId).first();
  if (!profile) return reply({ error: "Profil penulis tidak ditemui." }, 404);
  if (profile.status !== "active") return reply({ error: "Bayaran hanya boleh direkod untuk penulis aktif." }, 409);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ error: "Maklumat bayaran tidak sah." }, 400);
  const amount = body.amount_minor;
  const method = String(body.payment_method || "");
  const reference = String(body.payment_reference || "").trim();
  const note = String(body.note || "").trim();
  if (!Number.isSafeInteger(amount) || amount <= 0) return reply({ error: "Jumlah bayaran mesti lebih daripada RM0." }, 422);
  if (!["bank_transfer", "duitnow", "cash", "other"].includes(method)) return reply({ error: "Kaedah pembayaran tidak sah." }, 422);
  if (reference.length > 120 || note.length > 1000) return reply({ error: "Rujukan maksimum 120 aksara dan nota maksimum 1,000 aksara." }, 422);
  const id = crypto.randomUUID(), paidAt = nowIso();
  const result = await env.DB.prepare(
    "INSERT INTO author_payouts(id,author_profile_id,amount_minor,currency,payment_method,payment_reference,note,paid_at,created_by) " +
    "SELECT ?,?,?,'MYR',?,?,?,?,? WHERE ? <= (" +
    "SELECT COALESCE((SELECT SUM(re.royalty_amount_minor) FROM author_royalty_entries re JOIN commerce_orders o ON o.id=re.order_id AND o.status='paid' WHERE re.author_profile_id=?),0) - " +
    "COALESCE((SELECT SUM(p.amount_minor) FROM author_payouts p WHERE p.author_profile_id=?),0))"
  ).bind(id, profile.id, amount, method, reference, note, paidAt, actor, amount, profile.id, profile.id).run();
  if (Number(result.meta?.changes || 0) !== 1) return reply({ error: "Jumlah melebihi baki royalti yang belum dibayar. Muat semula baki dan cuba lagi." }, 409);
  await env.DB.prepare("INSERT INTO admin_audit(id,actor_email,action,resource_type,resource_id,details_json) VALUES(?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), actor, "author.royalty_payout_recorded", "author_profile", profile.id, JSON.stringify({ payout_id: id, amount_minor: amount, payment_method: method, payment_reference: reference })).run();
  return reply({ id, author_profile_id: profile.id, amount_minor: amount, paid_at: paidAt, recorded: true }, 201);
}
