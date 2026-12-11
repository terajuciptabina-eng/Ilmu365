const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = bytes => {
  let value = "";
  for (const byte of bytes) value += String.fromCharCode(byte);
  return btoa(value).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
};
const un64 = value => Uint8Array.from(
  atob(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4)),
  char => char.charCodeAt(0)
);
const safeEqual = (left, right) => {
  left = enc.encode(String(left)); right = enc.encode(String(right));
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) diff |= (left[i] || 0) ^ (right[i] || 0);
  return diff === 0;
};
async function hashPassword(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256);
  return "pbkdf2-sha256$100000$" + b64(salt) + "$" + b64(new Uint8Array(bits));
}
async function verifyPassword(password, stored) {
  try {
    const [scheme, rounds, salt] = stored.split("$");
    if (scheme !== "pbkdf2-sha256" || rounds !== "100000") return false;
    return safeEqual(await hashPassword(password, un64(salt)), stored);
  } catch { return false; }
}
async function issueToken(customer, env) {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET belum dikonfigurasi.");
  const head = b64(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const now = Math.floor(Date.now() / 1000);
  const body = b64(enc.encode(JSON.stringify({
    sub: customer.id, ver: Number(customer.session_version || 0),
    iat: now, exp: now + 604800, typ: "customer"
  })));
  const input = head + "." + body;
  const key = await crypto.subtle.importKey("raw", enc.encode(env.JWT_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return input + "." + b64(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(input))));
}
const CUSTOMER_SESSION_COOKIE = "__Host-ilmu365_customer_session";
const CUSTOMER_SESSION_TTL = 604800;
function readCustomerSessionCookie(request) {
  const cookie = request.headers.get("cookie") || "";
  const prefix = CUSTOMER_SESSION_COOKIE + "=";
  const entry = cookie.split(";").map(value => value.trim()).find(value => value.startsWith(prefix));
  return entry ? entry.slice(prefix.length) : "";
}
function customerSessionCookie(token) {
  return CUSTOMER_SESSION_COOKIE + "=" + token + "; Max-Age=" + CUSTOMER_SESSION_TTL + "; Path=/; HttpOnly; Secure; SameSite=Lax";
}
function clearCustomerSessionCookie() {
  return CUSTOMER_SESSION_COOKIE + "=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax";
}
function tokenNeedsRefresh(token) {
  try {
    const payload = JSON.parse(dec.decode(un64(token.split(".")[1])));
    return Number(payload.exp) - Math.floor(Date.now() / 1000) < 259200;
  } catch { return true; }
}
export async function authenticateCustomer(request, env) {
  const match = (request.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  const token = readCustomerSessionCookie(request) || match?.[1] || "";
  if (!token || !env.JWT_SECRET) return null;
  try {
    const [headerPart, payloadPart, signature] = token.split(".");
    const header = JSON.parse(dec.decode(un64(headerPart)));
    const claims = JSON.parse(dec.decode(un64(payloadPart)));
    if (header.alg !== "HS256" || header.typ !== "JWT" || claims.typ !== "customer" ||
        claims.exp <= Date.now() / 1000 || claims.iat > Date.now() / 1000 + 60 ||
        claims.exp - claims.iat > 604800) return null;
    const key = await crypto.subtle.importKey("raw", enc.encode(env.JWT_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("HMAC", key, un64(signature), enc.encode(headerPart + "." + payloadPart))) return null;
    const user = await env.DB.prepare("SELECT id,email,display_name,phone,is_active,session_version,email_verified_at FROM customers WHERE id=?").bind(claims.sub).first();
    if (!user || !user.is_active || Number(user.session_version) !== Number(claims.ver)) return null;
    if (emailVerificationEnabled(env) && !user.email_verified_at) return null;
    return user;
  } catch { return null; }
}
async function bodyJson(request) {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 8192) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
const reply = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });
const emailVerificationEnabled = env => String(env.CUSTOMER_EMAIL_VERIFICATION || "").toLowerCase() === "true";
const emailConfigured = env => Boolean(env.RESEND_API_KEY && env.CUSTOMER_EMAIL_FROM);
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
async function digestToken(token) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(token)));
  return [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
function createOpaqueToken() { return b64(crypto.getRandomValues(new Uint8Array(32))); }
async function sendEmail(env, to, subject, html) {
  if (!emailConfigured(env)) throw new Error("Penyedia e-mel belum dikonfigurasi.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ from: env.CUSTOMER_EMAIL_FROM, to: [to], subject, html })
  });
  if (!response.ok) {
    console.error("ILMU365 email delivery failed", response.status);
    throw new Error("E-mel tidak dapat dihantar buat masa ini.");
  }
}
async function issueEmailAction(customer, purpose, requestUrl, env) {
  const now = new Date();
  const since = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const recent = await env.DB.prepare("SELECT COUNT(*) AS total FROM customer_email_tokens WHERE customer_id=? AND purpose=? AND created_at>=?")
    .bind(customer.id, purpose, since).first();
  if (Number(recent?.total || 0) >= 3) return { limited: true };
  const token = createOpaqueToken();
  const tokenHash = await digestToken(token);
  const expiresAt = new Date(now.getTime() + (purpose === "verify_email" ? 24 : 1) * 60 * 60 * 1000).toISOString();
  await env.DB.prepare("UPDATE customer_email_tokens SET consumed_at=? WHERE customer_id=? AND purpose=? AND consumed_at IS NULL")
    .bind(now.toISOString(), customer.id, purpose).run();
  await env.DB.prepare("INSERT INTO customer_email_tokens(id,customer_id,email,purpose,token_hash,expires_at) VALUES(?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), customer.id, customer.email, purpose, tokenHash, expiresAt).run();
  const origin = new URL(requestUrl).origin;
  const action = purpose === "verify_email" ? "verify_email" : "reset_password";
  const link = origin + "/?" + action + "=" + encodeURIComponent(token);
  const safeName = escapeHtml(customer.display_name || "pelanggan ILMU365");
  const isVerify = purpose === "verify_email";
  const subject = isVerify ? "Sahkan e-mel akaun ILMU365" : "Tetapkan semula kata laluan ILMU365";
  const actionLabel = isVerify ? "Sahkan alamat e-mel" : "Tetapkan kata laluan baharu";
  const explanation = isVerify
    ? "Pautan ini sah selama 24 jam. Selepas pengesahan, anda boleh log masuk dan mengakses My Library."
    : "Pautan ini sah selama 1 jam dan hanya boleh digunakan sekali. Jika anda tidak meminta tetapan semula, abaikan e-mel ini.";
  await sendEmail(env, customer.email, subject,
    '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#172334;line-height:1.6">' +
    '<h2>ILMU 365</h2><p>Hai ' + safeName + ',</p><p>' + explanation + '</p>' +
    '<p><a href="' + link + '" style="display:inline-block;padding:13px 20px;background:#172334;color:#fff;text-decoration:none;border-radius:6px">' + actionLabel + '</a></p>' +
    '<p>Jika butang tidak berfungsi, salin pautan ini ke pelayar:</p><p style="word-break:break-all">' + link + '</p>' +
    '<p>Jika anda tidak membuat permintaan ini, anda boleh abaikan e-mel ini.</p></div>');
  return { sent: true };
}
async function consumeToken(env, token, purpose) {
  if (typeof token !== "string" || token.length < 30 || token.length > 200) return null;
  const tokenHash = await digestToken(token);
  const now = new Date().toISOString();
  const row = await env.DB.prepare("UPDATE customer_email_tokens SET consumed_at=? WHERE token_hash=? AND purpose=? AND consumed_at IS NULL AND expires_at>? RETURNING customer_id,email")
    .bind(now, tokenHash, purpose, now).first();
  return row || null;
}
function customerPayload(user) {
  return { id: user.id, email: user.email, name: user.display_name, phone: user.phone || "", role: "customer" };
}
export async function customerAuthRoute(request, url, env) {
  const path = url.pathname;
  if (path === "/api/customer/auth/register" && request.method === "POST") {
    const body = await bodyJson(request);
    if (!body) return reply({ error: "Permintaan tidak sah." }, 400);
    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "").trim();
    const password = String(body.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || name.length < 2 || name.length > 120 || password.length < 9 || password.length > 128)
      return reply({ error: "Nama, e-mel sah dan kata laluan minimum 9 aksara diperlukan." }, 400);
    const verification = emailVerificationEnabled(env);
    if (verification && !emailConfigured(env)) return reply({ error: "Pengesahan e-mel belum dikonfigurasi. Sila cuba kemudian." }, 503);
    const existing = await env.DB.prepare("SELECT id FROM customers WHERE email=?").bind(email).first();
    if (existing) return reply({ error: "E-mel telah mempunyai akaun. Sila log masuk." }, 409);
    const id = crypto.randomUUID();
    const password_hash = await hashPassword(password);
    try {
      await env.DB.prepare("INSERT INTO customers(id,email,display_name,password_hash) VALUES(?,?,?,?)")
        .bind(id, email, name, password_hash).run();
    } catch { return reply({ error: "Akaun tidak dapat didaftarkan. Semak e-mel dan cuba lagi." }, 409); }
    const user = { id, email, display_name: name, is_active: 1, session_version: 0 };
    if (verification) {
      try { await issueEmailAction(user, "verify_email", request.url, env); }
      catch { return reply({ success: true, verification_required: true, email_delivery: "failed", message: "Akaun diwujudkan tetapi e-mel pengesahan belum berjaya dihantar. Gunakan fungsi hantar semula pengesahan." }, 201); }
      return reply({ success: true, verification_required: true, message: "Akaun diwujudkan. Semak peti masuk untuk mengesahkan alamat e-mel." }, 201);
    }
    const token = await issueToken(user, env);
    return reply({ success: true, user: customerPayload(user) }, 201, { "set-cookie": customerSessionCookie(token) });
  }
  if (path === "/api/customer/auth/login" && request.method === "POST") {
    const body = await bodyJson(request);
    if (!body) return reply({ error: "Permintaan tidak sah." }, 400);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const key = ip + "|" + email;
    const window = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const attempts = await env.DB.prepare("SELECT COUNT(*) AS total FROM customer_login_attempts WHERE identity_key=? AND attempted_at>=?").bind(key, window).first();
    if (Number(attempts?.total || 0) >= 8) return reply({ error: "Terlalu banyak cubaan. Cuba semula selepas 15 minit." }, 429);
    const user = await env.DB.prepare("SELECT id,email,display_name,password_hash,is_active,session_version,email_verified_at FROM customers WHERE email=?").bind(email).first();
    if (!user || !user.is_active || !await verifyPassword(password, user.password_hash)) {
      await env.DB.prepare("INSERT INTO customer_login_attempts(id,identity_key) VALUES(?,?)").bind(crypto.randomUUID(), key).run();
      return reply({ error: "E-mel atau kata laluan tidak tepat." }, 401);
    }
    if (emailVerificationEnabled(env) && !user.email_verified_at) {
      if (emailConfigured(env)) {
        try { await issueEmailAction(user, "verify_email", request.url, env); } catch {}
      }
      return reply({ error: "Sahkan alamat e-mel anda sebelum log masuk. Semak peti masuk atau hantar semula pautan pengesahan.", verification_required: true }, 403);
    }
    await env.DB.prepare("DELETE FROM customer_login_attempts WHERE identity_key=?").bind(key).run();
    await env.DB.prepare("UPDATE customers SET last_login_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(user.id).run();
    const token = await issueToken(user, env);
    return reply({ success: true, user: customerPayload(user) }, 200, { "set-cookie": customerSessionCookie(token) });
  }
  if (path === "/api/customer/auth/verify-email" && request.method === "POST") {
    if (!emailVerificationEnabled(env)) return reply({ error: "Pengesahan e-mel belum diaktifkan." }, 404);
    const body = await bodyJson(request);
    const row = await consumeToken(env, body?.token, "verify_email");
    if (!row) return reply({ error: "Pautan pengesahan tidak sah atau telah tamat tempoh. Minta pautan baharu." }, 400);
    await env.DB.prepare("UPDATE customers SET email_verified_at=COALESCE(email_verified_at,?) WHERE id=?").bind(new Date().toISOString(), row.customer_id).run();
    return reply({ success: true, message: "Alamat e-mel berjaya disahkan. Anda boleh log masuk." });
  }
  if (path === "/api/customer/auth/resend-verification" && request.method === "POST") {
    if (!emailVerificationEnabled(env) || !emailConfigured(env)) return reply({ error: "Fungsi pengesahan e-mel belum tersedia." }, 503);
    const body = await bodyJson(request);
    const email = String(body?.email || "").trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const user = await env.DB.prepare("SELECT id,email,display_name,is_active,session_version,email_verified_at FROM customers WHERE email=?").bind(email).first();
      if (user?.is_active && !user.email_verified_at) {
        try { await issueEmailAction(user, "verify_email", request.url, env); } catch {}
      }
    }
    return reply({ success: true, message: "Jika akaun memerlukan pengesahan, pautan akan dihantar ke alamat e-mel tersebut." });
  }
  if (path === "/api/customer/auth/forgot-password" && request.method === "POST") {
    if (!emailConfigured(env)) return reply({ error: "Pemulihan kata laluan belum tersedia kerana penyedia e-mel belum dikonfigurasi." }, 503);
    const body = await bodyJson(request);
    const email = String(body?.email || "").trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const user = await env.DB.prepare("SELECT id,email,display_name,is_active FROM customers WHERE email=?").bind(email).first();
      if (user?.is_active) {
        try { await issueEmailAction(user, "password_reset", request.url, env); } catch {}
      }
    }
    return reply({ success: true, message: "Jika akaun wujud, pautan tetapan semula akan dihantar ke alamat e-mel berdaftar." });
  }
  if (path === "/api/customer/auth/reset-password" && request.method === "POST") {
    const body = await bodyJson(request);
    const password = String(body?.password || "");
    if (password.length < 9 || password.length > 128) return reply({ error: "Kata laluan baharu mesti antara 9 hingga 128 aksara." }, 400);
    const row = await consumeToken(env, body?.token, "password_reset");
    if (!row) return reply({ error: "Pautan tetapan semula tidak sah atau telah tamat tempoh. Minta pautan baharu." }, 400);
    const passwordHash = await hashPassword(password);
    await env.DB.prepare("UPDATE customers SET password_hash=?,session_version=session_version+1 WHERE id=?").bind(passwordHash, row.customer_id).run();
    return reply({ success: true, message: "Kata laluan berjaya ditetapkan semula. Log masuk menggunakan kata laluan baharu." }, 200, { "set-cookie": clearCustomerSessionCookie() });
  }
  if (path === "/api/customer/auth/me" && request.method === "GET") {
    const user = await authenticateCustomer(request, env);
    if (!user) return reply({ error: "Sesi tidak sah." }, 401, { "set-cookie": clearCustomerSessionCookie() });
    const cookieToken = readCustomerSessionCookie(request);
    if (!cookieToken || tokenNeedsRefresh(cookieToken)) {
      const token = await issueToken(user, env);
      return reply({ user: customerPayload(user) }, 200, { "set-cookie": customerSessionCookie(token) });
    }
    return reply({ user: customerPayload(user) });
  }
  if (path === "/api/customer/auth/logout" && request.method === "POST") {
    const user = await authenticateCustomer(request, env);
    if (user) await env.DB.prepare("UPDATE customers SET session_version=session_version+1 WHERE id=?").bind(user.id).run();
    return reply({ success: true }, 200, { "set-cookie": clearCustomerSessionCookie() });
  }
  return null;
}
