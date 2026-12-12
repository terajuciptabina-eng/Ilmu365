const DEFAULT_FROM = "ilmu365@hellogomogie.com";
const MAX_ATTEMPTS = 8;
let cachedAccessToken = "";
let cachedAccessTokenExpiresAt = 0;

const trimBase = value => String(value || "").replace(/\/+$/, "");
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
const money = minor => new Intl.NumberFormat("ms-MY", {
  style: "currency", currency: "MYR"
}).format(Number(minor || 0) / 100);


const authorEventLabels = {
  profile_pending: "Profil penulis diterima",
  profile_approved: "Profil penulis diluluskan",
  profile_rejected: "Permohonan penulis tidak diluluskan",
  profile_suspended: "Status profil penulis dikemas kini",
  book_submitted: "Manuskrip diterima untuk semakan",
  correction_requested: "Tindakan diperlukan untuk manuskrip",
  book_approved: "Manuskrip diluluskan",
  book_rejected: "Keputusan semakan manuskrip",
  book_published: "Buku anda telah diterbitkan"
};

export async function queueAuthorWorkflowNotification(env, { profileId, bookId = null, type, note = "", dedupeKey }) {
  const profile = await env.DB.prepare("SELECT id,email,display_name FROM author_profiles WHERE id=?").bind(profileId).first();
  if (!profile?.email || !authorEventLabels[type]) return { queued: false };
  let book = null;
  if (bookId) book = await env.DB.prepare("SELECT id,title,status FROM books WHERE id=? AND author_profile_id=?").bind(bookId,profileId).first();
  const payload = { author_name: profile.display_name, title: book?.title || "", status: book?.status || "", note: String(note || "").slice(0,5000), event_label: authorEventLabels[type] };
  const now = new Date().toISOString();
  await env.DB.prepare("INSERT OR IGNORE INTO author_email_outbox(id,dedupe_key,author_profile_id,book_id,recipient_email,notification_type,payload_json,status,attempt_count,next_attempt_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'pending',0,?,?,?)")
    .bind(crypto.randomUUID(),dedupeKey,profileId,bookId,profile.email,type,JSON.stringify(payload),now,now,now).run();
  return { queued: true };
}

function authorWorkflowEmail(row) {
  const p = JSON.parse(row.payload_json || "{}");
  const safe = value => escapeHtml(value);
  const subject = p.event_label + " — ILMU 365";
  const note = p.note ? '<div style="margin:22px 0;padding:16px;background:#f7f6f2;border-left:3px solid #a18453"><b>Maklum balas / pertanyaan Admin</b><p style="white-space:pre-wrap">' + safe(p.note) + '</p></div>' : "";
  const html = '<div style="margin:0;background:#f7f6f2;padding:28px 14px;font-family:Arial,sans-serif;color:#172334"><div style="max-width:600px;margin:auto;background:#fff;border:1px solid #e7e1d6;padding:32px 26px"><p style="font-size:12px;letter-spacing:3px;font-weight:bold;color:#a18453">ILMU 365 · PORTAL PENULIS</p><h1 style="font-family:Georgia,serif;font-size:28px;line-height:1.2">' + safe(p.event_label) + '</h1><p>Hai ' + safe(p.author_name) + ',</p><p>' + (p.title ? 'Kemaskini terkini untuk buku <b>' + safe(p.title) + '</b>.' : 'Terdapat kemaskini pada profil penulis anda.') + '</p>' + (p.status ? '<p>Status semasa: <b>' + safe(p.status) + '</b></p>' : '') + note + '<p>Sila log masuk ke <a href="https://ilmu365.hellogomogie.com/author">Portal Penulis ILMU 365</a> untuk melihat butiran dan tindakan seterusnya.</p><p style="font-size:12px;color:#7b8490">E-mel ini dihantar secara automatik oleh ILMU 365. Balasan terus kepada e-mel ini mungkin tidak dipantau.</p></div></div>';
  return { subject, html };
}

export async function deliverPendingAuthorNotifications(env, limit = 25) {
  if (!zohoMailConfigured(env)) return { sent: 0, configured: false };
  const now = new Date().toISOString();
  const stale = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  await env.DB.prepare("UPDATE author_email_outbox SET status='failed',next_attempt_at=?,updated_at=? WHERE status='sending' AND updated_at<?").bind(now,now,stale).run();
  const pending = await env.DB.prepare("SELECT * FROM author_email_outbox WHERE status IN ('pending','failed') AND attempt_count<8 AND (next_attempt_at IS NULL OR next_attempt_at<=?) ORDER BY created_at LIMIT ?").bind(now,Math.min(100,Math.max(1,limit))).all();
  let sent = 0;
  for (const candidate of pending.results || []) {
    const claimed = await env.DB.prepare("UPDATE author_email_outbox SET status='sending',attempt_count=attempt_count+1,updated_at=? WHERE id=? AND status IN ('pending','failed') AND attempt_count<8 AND (next_attempt_at IS NULL OR next_attempt_at<=?) RETURNING *").bind(now,candidate.id,now).first();
    if (!claimed) continue;
    try {
      const content = authorWorkflowEmail(claimed);
      const providerId = await sendZohoEmail(env,{to:claimed.recipient_email,subject:content.subject,html:content.html});
      const done = new Date().toISOString();
      await env.DB.prepare("UPDATE author_email_outbox SET status='sent',provider_message_id=?,last_error=NULL,sent_at=?,updated_at=? WHERE id=? AND status='sending'").bind(providerId || null,done,done,claimed.id).run();
      sent++;
    } catch(error) {
      const failed = new Date().toISOString();
      const delay = Math.min(360,5 * (2 ** Math.max(0,Number(claimed.attempt_count || 1)-1)));
      const retry = new Date(Date.now()+delay*60000).toISOString();
      await env.DB.prepare("UPDATE author_email_outbox SET status='failed',last_error=?,next_attempt_at=?,updated_at=? WHERE id=? AND status='sending'").bind(String(error?.message || "Email delivery failed").slice(0,1000),retry,failed,claimed.id).run();
    }
  }
  return { sent, configured: true };
}

export function zohoMailConfigured(env) {
  return Boolean(
    env.ZOHO_CLIENT_ID && env.ZOHO_CLIENT_SECRET &&
    env.ZOHO_REFRESH_TOKEN && env.ZOHO_ACCOUNT_ID
  );
}

async function getZohoAccessToken(env) {
  if (cachedAccessToken && cachedAccessTokenExpiresAt > Date.now() + 60000) return cachedAccessToken;
  const accountsBase = trimBase(env.ZOHO_ACCOUNTS_BASE_URL || "https://accounts.zoho.com");
  const body = new URLSearchParams({
    refresh_token: env.ZOHO_REFRESH_TOKEN,
    client_id: env.ZOHO_CLIENT_ID,
    client_secret: env.ZOHO_CLIENT_SECRET,
    grant_type: "refresh_token"
  });
  const response = await fetch(accountsBase + "/oauth/v2/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.access_token) {
    cachedAccessToken = "";
    cachedAccessTokenExpiresAt = 0;
    throw new Error("Zoho OAuth token refresh failed (" + response.status + ").");
  }
  cachedAccessToken = result.access_token;
  cachedAccessTokenExpiresAt = Date.now() + Math.max(60, Number(result.expires_in || 3600) - 60) * 1000;
  return cachedAccessToken;
}

export async function sendZohoEmail(env, { to, subject, html }) {
  if (!zohoMailConfigured(env)) throw new Error("Zoho Mail transactional credentials are not configured.");
  const accessToken = await getZohoAccessToken(env);
  const mailBase = trimBase(env.ZOHO_MAIL_API_BASE || "https://mail.zoho.com");
  const accountId = encodeURIComponent(String(env.ZOHO_ACCOUNT_ID));
  const response = await fetch(mailBase + "/api/accounts/" + accountId + "/messages", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      authorization: "Zoho-oauthtoken " + accessToken
    },
    body: JSON.stringify({
      fromAddress: env.ZOHO_FROM_ADDRESS || DEFAULT_FROM,
      toAddress: to,
      subject,
      content: html,
      mailFormat: "html",
      askReceipt: "no"
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || (result.status?.code && Number(result.status.code) !== 200)) {
    throw new Error("Zoho Mail rejected the message (" + response.status + ").");
  }
  return String(result.data?.messageId || result.data?.mailId || "");
}

function buyerEmailHtml(payload) {
  const items = payload.items.map(item =>
    '<tr><td style="padding:10px 0;border-bottom:1px solid #e9e5dc">' +
    escapeHtml(item.title) + '</td><td style="padding:10px 0;border-bottom:1px solid #e9e5dc;text-align:right">' +
    money(item.line_total_minor) + "</td></tr>"
  ).join("");
  const free = Number(payload.total_minor) === 0;
  return '<div style="margin:0;background:#f7f6f2;padding:28px 14px;font-family:Arial,sans-serif;color:#172334">' +
    '<div style="max-width:600px;margin:auto;background:#fff;border:1px solid #e7e1d6;padding:32px 26px">' +
    '<p style="font-size:12px;letter-spacing:3px;font-weight:bold;color:#a18453">ILMU 365</p>' +
    '<h1 style="font-family:Georgia,serif;font-size:30px;line-height:1.2"> ' +
    (free ? "Buku anda sudah tersedia." : "Pembayaran disahkan.") + '</h1>' +
    '<p>Hai ' + escapeHtml(payload.customer_name) + ',</p><p>' +
    (free ? "Pendaftaran buku percuma anda berjaya." : "Terima kasih. Pembayaran anda telah disahkan oleh ToyyibPay.") +
    ' Buku yang disenaraikan di bawah kini tersedia dalam My Library.</p>' +
    '<table style="width:100%;border-collapse:collapse;margin:22px 0"><thead><tr><th style="text-align:left;padding:10px 0;border-bottom:1px solid #dcd5c8">Buku</th><th style="text-align:right;padding:10px 0;border-bottom:1px solid #dcd5c8">Jumlah</th></tr></thead><tbody>' +
    items + (Number(payload.payment_fee_minor) > 0 ? '<tr><td style="padding:10px 0;border-bottom:1px solid #e9e5dc">Caj pembayaran ToyyibPay</td><td style="padding:10px 0;border-bottom:1px solid #e9e5dc;text-align:right">' + money(payload.payment_fee_minor) + '</td></tr>' : '') + '</tbody><tfoot><tr><td style="padding:14px 0;font-weight:bold">Jumlah dibayar</td><td style="padding:14px 0;text-align:right;font-weight:bold">' +
    money(payload.total_minor) + '</td></tr></tfoot></table>' +
    '<p style="font-size:13px;color:#667181">Rujukan pesanan: ' + escapeHtml(payload.order_id) + '</p>' +
    (payload.payment_reference ? '<p style="font-size:13px;color:#667181">Rujukan pembayaran: ' + escapeHtml(payload.payment_reference) + '</p>' : '') +
    '<p style="margin:26px 0"><a href="https://ilmu365.hellogomogie.com/?account=1" style="display:inline-block;background:#142033;color:#fff;padding:14px 22px;text-decoration:none">Buka My Library →</a></p>' +
    '<p style="font-size:12px;color:#7b8490">Simpan e-mel ini sebagai rekod pesanan anda.</p></div></div>';
}

function sellerEmailHtml(payload) {
  const items = payload.items.map(item =>
    '<tr><td style="padding:10px 0;border-bottom:1px solid #e9e5dc">' +
    escapeHtml(item.title) + (Number(item.quantity) > 1 ? " × " + Number(item.quantity) : "") +
    '</td><td style="padding:10px 0;border-bottom:1px solid #e9e5dc;text-align:right">' +
    money(item.line_total_minor) + "</td></tr>"
  ).join("");
  return '<div style="margin:0;background:#f7f6f2;padding:28px 14px;font-family:Arial,sans-serif;color:#172334">' +
    '<div style="max-width:600px;margin:auto;background:#fff;border:1px solid #e7e1d6;padding:32px 26px">' +
    '<p style="font-size:12px;letter-spacing:3px;font-weight:bold;color:#a18453">ILMU 365 · NOTIS PENJUAL</p>' +
    '<h1 style="font-family:Georgia,serif;font-size:30px;line-height:1.2">Jualan buku baharu!</h1>' +
    '<p>Hai ' + escapeHtml(payload.seller_name) + ',</p><p>Buku anda telah dibeli dan pembayaran pesanan telah disahkan.</p>' +
    '<table style="width:100%;border-collapse:collapse;margin:22px 0"><thead><tr><th style="text-align:left;padding:10px 0;border-bottom:1px solid #dcd5c8">Buku</th><th style="text-align:right;padding:10px 0;border-bottom:1px solid #dcd5c8">Nilai jualan</th></tr></thead><tbody>' +
    items + '</tbody><tfoot><tr><td style="padding:14px 0;font-weight:bold">Jumlah jualan buku anda</td><td style="padding:14px 0;text-align:right;font-weight:bold">' +
    money(payload.total_minor) + '</td></tr></tfoot></table>' +
    '<p>Nama pembeli: ' + escapeHtml(payload.customer_name) + '</p>' +
    '<p style="font-size:13px;color:#667181">Rujukan pesanan: ' + escapeHtml(payload.order_id) + '</p>' +
    '<p style="font-size:12px;color:#7b8490">Notis ini mengesahkan jualan direkodkan. Ia bukan pengesahan pembayaran keluar atau pindahan hasil kepada penjual.</p>' +
    '</div></div>';
}


function adminEmailHtml(payload) {
  const items = payload.items.map(item =>
    '<tr><td style="padding:10px 0;border-bottom:1px solid #e9e5dc">' +
    escapeHtml(item.title) + (Number(item.quantity) > 1 ? " × " + Number(item.quantity) : "") +
    '</td><td style="padding:10px 0;border-bottom:1px solid #e9e5dc;text-align:right">' +
    money(item.line_total_minor) + "</td></tr>"
  ).join("");
  return '<div style="margin:0;background:#f7f6f2;padding:28px 14px;font-family:Arial,sans-serif;color:#172334">' +
    '<div style="max-width:600px;margin:auto;background:#fff;border:1px solid #e7e1d6;padding:32px 26px">' +
    '<p style="font-size:12px;letter-spacing:3px;font-weight:bold;color:#a18453">ILMU 365 · LAPORAN PENTADBIR</p>' +
    '<h1 style="font-family:Georgia,serif;font-size:30px;line-height:1.2">Jualan baharu direkodkan</h1>' +
    '<p>Hai Pasukan ILMU 365,</p><p>Satu pesanan berbayar telah disahkan. Berikut ialah ringkasan jualan untuk rekod pentadbiran.</p>' +
    '<table style="width:100%;border-collapse:collapse;margin:22px 0"><thead><tr><th style="text-align:left;padding:10px 0;border-bottom:1px solid #dcd5c8">Buku</th><th style="text-align:right;padding:10px 0;border-bottom:1px solid #dcd5c8">Nilai jualan</th></tr></thead><tbody>' +
    items + '</tbody><tfoot><tr><td style="padding:14px 0;font-weight:bold">Jumlah pesanan</td><td style="padding:14px 0;text-align:right;font-weight:bold">' +
    money(payload.total_minor) + '</td></tr></tfoot></table>' +
    '<p>Nama pembeli: ' + escapeHtml(payload.customer_name) + '</p>' +
    '<p style="font-size:13px;color:#667181">Rujukan pesanan: ' + escapeHtml(payload.order_id) + '</p>' +
    '<p style="font-size:12px;color:#7b8490">Notis ini untuk pemantauan jualan sahaja. Ia bukan arahan pembayaran royalti atau pengesahan pindahan kepada penulis.</p>' +
    '</div></div>';
}

export function notificationContent(row) {
  const payload = JSON.parse(row.payload_json || "{}");
  if (row.notification_type === "buyer_receipt") {
    return {
      subject: Number(payload.total_minor) === 0
        ? "Buku anda tersedia di My Library — ILMU 365"
        : "Pembayaran disahkan — ILMU 365",
      html: buyerEmailHtml(payload)
    };
  }
  if (row.notification_type === "admin_sale") {
    return { subject: "Notifikasi jualan baharu — ILMU 365", html: adminEmailHtml(payload) };
  }
  return { subject: "Jualan buku baharu — ILMU 365", html: sellerEmailHtml(payload) };
}

export async function queuePaidOrderNotifications(orderId, env, paymentDetails = {}) {
  const order = await env.DB.prepare(
    "SELECT id, customer_name, customer_email, subtotal_minor, currency, payment_reference, paid_at, status FROM commerce_orders WHERE id=?"
  ).bind(orderId).first();
  if (!order || order.status !== "paid" || !order.customer_email) return { queued: 0 };
  const now = new Date().toISOString();
  // Snapshot the agreed per-book royalty rate at the moment a paid sale is confirmed.
  // Repeated settlement/notification calls remain safe because order_item_id is unique.
  await env.DB.prepare(
    "INSERT OR IGNORE INTO author_royalty_entries(id,order_item_id,order_id,book_id,author_profile_id,title_snapshot,quantity,gross_amount_minor,royalty_rate_bps,royalty_amount_minor,created_at) " +
    "SELECT lower(hex(randomblob(16))),oi.id,oi.order_id,oi.book_id,ap.id,oi.title_snapshot,oi.quantity," +
    "(oi.unit_price_minor*oi.quantity),b.royalty_rate_bps," +
    "CAST(((oi.unit_price_minor*oi.quantity*b.royalty_rate_bps)+5000)/10000 AS INTEGER),? " +
    "FROM commerce_order_items oi JOIN books b ON b.id=oi.book_id " +
    "JOIN author_profiles ap ON ap.id=b.author_profile_id AND ap.status='active' " +
    "WHERE oi.order_id=? AND b.royalty_rate_bps IS NOT NULL"
  ).bind(now, order.id).run();
  const itemResult = await env.DB.prepare(
    "SELECT oi.title_snapshot, oi.unit_price_minor, oi.quantity, ap.email AS author_email, ap.display_name AS author_name " +
    "FROM commerce_order_items oi JOIN books b ON b.id=oi.book_id " +
    "LEFT JOIN author_profiles ap ON ap.id=b.author_profile_id AND ap.status='active' " +
    "WHERE oi.order_id=? ORDER BY oi.id"
  ).bind(orderId).all();
  const items = (itemResult.results || []).map(item => ({
    title: item.title_snapshot,
    unit_price_minor: Number(item.unit_price_minor || 0),
    quantity: Number(item.quantity || 1),
    line_total_minor: Number(item.unit_price_minor || 0) * Number(item.quantity || 1),
    author_email: item.author_email || "",
    author_name: item.author_name || ""
  }));
  if (!items.length) return { queued: 0 };
  const buyerPayload = {
    order_id: order.id,
    customer_name: order.customer_name,
    total_minor: Number(paymentDetails.paid_total_minor ?? order.subtotal_minor ?? 0),
    book_subtotal_minor: Number(order.subtotal_minor || 0),
    payment_fee_minor: Number(paymentDetails.payment_fee_minor || 0),
    currency: order.currency || "MYR",
    payment_reference: order.payment_reference || "",
    paid_at: order.paid_at || now,
    items: items.map(({ title, quantity, line_total_minor }) => ({ title, quantity, line_total_minor }))
  };
  const statements = [
    env.DB.prepare(
      "INSERT OR IGNORE INTO commerce_email_outbox(id,order_id,notification_type,recipient_email,payload_json,status,attempt_count,next_attempt_at,created_at,updated_at) VALUES(?,?,?,?,?,'pending',0,?,?,?)"
    ).bind(crypto.randomUUID(), order.id, "buyer_receipt", order.customer_email, JSON.stringify(buyerPayload), now, now, now)
  ];
  if (Number(order.subtotal_minor || 0) > 0) {
    const authors = new Map();
    for (const item of items) {
      if (!item.author_email) continue;
      const current = authors.get(item.author_email) || { seller_name: item.author_name, items: [], total_minor: 0 };
      current.items.push({ title: item.title, quantity: item.quantity, line_total_minor: item.line_total_minor });
      current.total_minor += item.line_total_minor;
      authors.set(item.author_email, current);
    }
    for (const [email, author] of authors) {
      const payload = { order_id: order.id, customer_name: order.customer_name, seller_name: author.seller_name, total_minor: author.total_minor, items: author.items };
      statements.push(env.DB.prepare(
        "INSERT OR IGNORE INTO commerce_email_outbox(id,order_id,notification_type,recipient_email,payload_json,status,attempt_count,next_attempt_at,created_at,updated_at) VALUES(?,?,?,?,?,'pending',0,?,?,?)"
      ).bind(crypto.randomUUID(), order.id, "author_sale", email, JSON.stringify(payload), now, now, now));
    }
    const adminResult = await env.DB.prepare("SELECT email,display_name FROM admin_users WHERE role IN ('super_admin','publisher') AND is_active=1 ORDER BY email").all();
    const adminPayload = { order_id: order.id, customer_name: order.customer_name, seller_name: "Pasukan ILMU 365", total_minor: Number(order.subtotal_minor || 0), items: items.map(({title,quantity,line_total_minor})=>({title,quantity,line_total_minor})) };
    for (const admin of adminResult.results || []) {
      if (!admin.email) continue;
      statements.push(env.DB.prepare(
        "INSERT OR IGNORE INTO commerce_email_outbox(id,order_id,notification_type,recipient_email,payload_json,status,attempt_count,next_attempt_at,created_at,updated_at) VALUES(?,?,?,?,?,'pending',0,?,?,?)"
      ).bind(crypto.randomUUID(), order.id, "admin_sale", admin.email, JSON.stringify(adminPayload), now, now, now));
    }
  }
  await env.DB.batch(statements);
  await deliverPendingOrderNotifications(env, 10);
  return { queued: statements.length };
}

export async function deliverPendingOrderNotifications(env, limit = 25) {
  if (!zohoMailConfigured(env)) return { sent: 0, configured: false };
  const now = new Date().toISOString();
  const staleBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  await env.DB.prepare(
    "UPDATE commerce_email_outbox SET status='failed',next_attempt_at=?,updated_at=? WHERE status='sending' AND updated_at<?"
  ).bind(now, now, staleBefore).run();
  const pending = await env.DB.prepare(
    "SELECT * FROM commerce_email_outbox WHERE status IN ('pending','failed') AND attempt_count<? AND (next_attempt_at IS NULL OR next_attempt_at<=?) ORDER BY created_at LIMIT ?"
  ).bind(MAX_ATTEMPTS, now, Math.min(100, Math.max(1, limit))).all();
  let sent = 0;
  for (const candidate of pending.results || []) {
    const claimed = await env.DB.prepare(
      "UPDATE commerce_email_outbox SET status='sending',attempt_count=attempt_count+1,updated_at=? WHERE id=? AND status IN ('pending','failed') AND attempt_count<? AND (next_attempt_at IS NULL OR next_attempt_at<=?) RETURNING *"
    ).bind(now, candidate.id, MAX_ATTEMPTS, now).first();
    if (!claimed) continue;
    try {
      const content = notificationContent(claimed);
      const providerId = await sendZohoEmail(env, {
        to: claimed.recipient_email,
        subject: content.subject,
        html: content.html
      });
      const completedAt = new Date().toISOString();
      await env.DB.prepare(
        "UPDATE commerce_email_outbox SET status='sent',provider_message_id=?,last_error=NULL,sent_at=?,updated_at=? WHERE id=? AND status='sending'"
      ).bind(providerId || null, completedAt, completedAt, claimed.id).run();
      sent++;
    } catch (error) {
      const failedAt = new Date().toISOString();
      const delayMinutes = Math.min(360, 5 * (2 ** Math.max(0, Number(claimed.attempt_count || 1) - 1)));
      const nextAttempt = new Date(Date.now() + delayMinutes * 60000).toISOString();
      await env.DB.prepare(
        "UPDATE commerce_email_outbox SET status='failed',last_error=?,next_attempt_at=?,updated_at=? WHERE id=? AND status='sending'"
      ).bind(String(error?.message || "Email delivery failed").slice(0, 240), nextAttempt, failedAt, claimed.id).run();
      console.error("ILMU365 transactional email delivery failed", claimed.notification_type, claimed.id, error?.message || "unknown");
    }
  }
  return { sent, configured: true };
}
