function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}
function decodeJsonPart(value) { return JSON.parse(new TextDecoder().decode(decodeBase64Url(value))); }
export async function verifyAccessIdentity(request, env) {
  const team = String(env.ACCESS_TEAM_DOMAIN || "").trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
  const audience = String(env.ACCESS_AUD || "").trim();
  const allowedEmails = String(env.ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (!team || !audience || !allowedEmails.length) return { ok: false, status: 503, error: "Kawalan akses pentadbir belum dikonfigurasi." };
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return { ok: false, status: 401, error: "Pengesahan pentadbir diperlukan." };
  try {
    const parts = token.split(".");
    if (parts.length !== 3) throw new Error("JWT format tidak sah.");
    const header = decodeJsonPart(parts[0]);
    const claims = decodeJsonPart(parts[1]);
    const issuer = "https://" + team;
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== "RS256" || typeof header.kid !== "string") throw new Error("Algoritma JWT tidak diterima.");
    if (claims.iss !== issuer || !Array.isArray(claims.aud) || !claims.aud.includes(audience)) throw new Error("Penerbit atau audience token tidak sepadan.");
    if (!Number.isFinite(claims.exp) || claims.exp <= now || (claims.nbf && claims.nbf > now + 60)) throw new Error("Token luput.");
    if (typeof claims.email !== "string" || !allowedEmails.includes(claims.email.toLowerCase())) return { ok: false, status: 403, error: "Akaun ini tidak mempunyai akses pentadbir." };
    const jwksResponse = await fetch(issuer + "/cdn-cgi/access/certs", { cf: { cacheTtl: 3600, cacheEverything: true } });
    if (!jwksResponse.ok) throw new Error("Kunci pengesahan tidak dapat diperoleh.");
    const jwks = await jwksResponse.json();
    const jwk = (jwks.keys || []).find((key) => key.kid === header.kid && key.kty === "RSA");
    if (!jwk) throw new Error("Kunci token tidak ditemui.");
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, decodeBase64Url(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
    if (!valid) throw new Error("Tandatangan tidak sah.");
    return { ok: true, email: claims.email.toLowerCase() };
  } catch {
    return { ok: false, status: 401, error: "Token akses tidak sah." };
  }
}
