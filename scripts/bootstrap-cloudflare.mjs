import { readFile } from "node:fs/promises";

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
const accessTeam = process.env.ACCESS_TEAM_DOMAIN?.trim();
const accessAud = process.env.ACCESS_AUD?.trim();
const adminEmails = process.env.ADMIN_EMAILS?.trim();

for (const [name, value] of Object.entries({ CLOUDFLARE_ACCOUNT_ID: accountId, CLOUDFLARE_API_TOKEN: token })) {
  if (!value) throw new Error(`Missing required GitHub secret: ${name}`);
}
const accessValues = [accessTeam, accessAud, adminEmails];
if (accessValues.some(Boolean) && !accessValues.every(Boolean)) {
  throw new Error("Configure all three Access variables together, or leave all three empty until the Access application is ready.");
}
if (!/^[a-f0-9]{32}$/i.test(accountId)) throw new Error("CLOUDFLARE_ACCOUNT_ID must be a 32-character Cloudflare account ID.");
if (adminEmails && !adminEmails.split(",").some((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
  throw new Error("ADMIN_EMAILS must contain at least one valid administrator email.");
}

const apiBase = `https://api.cloudflare.com/client/v4/accounts/${accountId}`;
async function cf(path, options = {}) {
  const response = await fetch(apiBase + path, {
    ...options,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...(options.headers || {}) }
  });
  const payload = await response.json();
  if (!response.ok || !payload.success) {
    const errors = (payload.errors || []).map((error) => error.message).join("; ");
    throw new Error(`Cloudflare API ${options.method || "GET"} ${path} failed: ${errors || response.statusText}`);
  }
  return payload.result;
}

const databases = await cf("/d1/database?per_page=1000");
let database = databases.find((item) => item.name === "ilmu365-db");
if (!database) {
  database = await cf("/d1/database", { method: "POST", body: JSON.stringify({ name: "ilmu365-db" }) });
  console.log("Created dedicated D1 database ilmu365-db.");
} else {
  console.log("Reusing the existing D1 database named ilmu365-db in the selected account.");
}

const bucketResponse = await cf("/r2/buckets?per_page=1000");
const buckets = bucketResponse.buckets || [];
if (!buckets.some((item) => item.name === "ilmu365-private-books")) {
  await cf("/r2/buckets", { method: "POST", body: JSON.stringify({ name: "ilmu365-private-books", locationHint: "apac" }) });
  console.log("Created private R2 bucket ilmu365-private-books (no public domain is configured).");
} else {
  console.log("Reusing the existing R2 bucket ilmu365-private-books.");
}

const config = JSON.parse(await readFile("wrangler.jsonc", "utf8"));
config.account_id = accountId;
config.d1_databases = (config.d1_databases || []).map((binding) => binding.binding === "DB"
  ? { ...binding, database_id: database.uuid }
  : binding);
if (!config.d1_databases.some((binding) => binding.binding === "DB")) {
  config.d1_databases.push({ binding: "DB", database_name: "ilmu365-db", database_id: database.uuid, migrations_dir: "migrations" });
}
config.r2_buckets = (config.r2_buckets || []).filter((binding) => binding.binding !== "EBOOKS_BUCKET");
config.r2_buckets.push({ binding: "EBOOKS_BUCKET", bucket_name: "ilmu365-private-books" });
config.vars = {
  ...(config.vars || {}),
  ACCESS_TEAM_DOMAIN: accessTeam ? accessTeam.replace(/^https?:\/\//, "").replace(/\/$/, "") : "",
  ACCESS_AUD: accessAud || "",
  ADMIN_EMAILS: adminEmails || ""
};
await (await import("node:fs/promises")).writeFile("wrangler.jsonc", JSON.stringify(config, null, 2) + "\n");
console.log("Prepared Worker configuration with D1, private R2 binding and Cloudflare Access verification settings.");
