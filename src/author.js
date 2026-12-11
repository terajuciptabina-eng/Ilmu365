import { authenticateAdmin } from "./auth.js";
import { authenticateCustomer } from "./customer-auth.js";

const reply = (data, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

async function identity(request, env) {
  const admin = await authenticateAdmin(request, env);
  if (admin) return { kind: "admin", id: admin.id, email: admin.email, name: admin.display_name };
  const customer = await authenticateCustomer(request, env);
  if (customer) return { kind: "customer", id: customer.id, email: customer.email, name: customer.display_name };
  return null;
}

export async function authorRoute(request, url, env) {
  const user = await identity(request, env);
  if (!user) return reply({ error: "Log masuk diperlukan untuk mengakses dashboard penulis." }, 401);
  const ownerColumn = user.kind === "admin" ? "admin_user_id" : "customer_id";
  const profile = await env.DB.prepare(
    "SELECT id,email,display_name,bio,status,created_at,updated_at FROM author_profiles WHERE " + ownerColumn + "=?"
  ).bind(user.id).first();

  if (url.pathname === "/api/author/profile" && request.method === "GET") {
    return reply({ profile: profile || null, can_apply: !profile });
  }

  if (url.pathname === "/api/author/profile" && request.method === "POST") {
    if (profile) return reply({ error: "Profil penulis telah wujud." }, 409);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return reply({ error: "Maklumat profil tidak sah." }, 400);
    const displayName = String(body.display_name || user.name || "").trim();
    const bio = String(body.bio || "").trim();
    if (displayName.length < 2 || displayName.length > 120 || bio.length > 2000)
      return reply({ error: "Nama penulis mesti 2–120 aksara dan bio maksimum 2,000 aksara." }, 400);
    const id = crypto.randomUUID();
    const status = user.kind === "admin" ? "active" : "pending";
    try {
      await env.DB.prepare(
        "INSERT INTO author_profiles(id,customer_id,admin_user_id,email,display_name,bio,status) VALUES(?,?,?,?,?,?,?)"
      ).bind(id, user.kind === "customer" ? user.id : null, user.kind === "admin" ? user.id : null, user.email, displayName, bio, status).run();
    } catch {
      return reply({ error: "Profil penulis untuk akaun ini atau e-mel ini telah wujud." }, 409);
    }
    return reply({ profile: { id, email: user.email, display_name: displayName, bio, status }, created: true }, 201);
  }

  if (url.pathname === "/api/author/books" && request.method === "GET") {
    if (!profile) return reply({ error: "Lengkapkan profil penulis terlebih dahulu." }, 409);
    if (profile.status !== "active") return reply({ books: [], profile_status: profile.status });
    const { results } = await env.DB.prepare(
      "SELECT id,slug,title,author,category_slug,description,price_minor,price_set,status,cover_path,published_at,updated_at FROM books WHERE author_profile_id=? ORDER BY updated_at DESC LIMIT 200"
    ).bind(profile.id).all();
    return reply({ books: results, profile_status: profile.status });
  }

  return reply({ error: "Endpoint penulis tidak ditemui." }, 404);
}
