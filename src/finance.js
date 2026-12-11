const reply = (data, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });
const clampInt = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};
export async function getCommissionSettings(env) {
  const row = await env.DB.prepare("SELECT setting_value, updated_at, updated_by FROM system_settings WHERE setting_key='platform_commission_bps'").first();
  return reply({ platform_commission_bps: clampInt(row?.setting_value, 0, 10000, 3000), publisher_share_bps: 10000 - clampInt(row?.setting_value, 0, 10000, 3000), updated_at: row?.updated_at || null, updated_by: row?.updated_by || null });
}
export async function updateCommissionSettings(request, env, actor) {
  const body = await request.json().catch(() => ({}));
  const bps = Number(body.platform_commission_bps);
  if (!Number.isInteger(bps) || bps < 0 || bps > 10000) return reply({ error: "Komisen platform mesti antara 0% hingga 100%." }, 400);
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO system_settings(setting_key,setting_value,updated_by,updated_at) VALUES('platform_commission_bps',?,?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_by=excluded.updated_by,updated_at=excluded.updated_at").bind(String(bps), actor, now),
    env.DB.prepare("INSERT INTO admin_audit(id,actor_email,action,resource_type,resource_id,details_json) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(), actor, "finance.commission_rate_changed", "finance_settings", "platform_commission_bps", JSON.stringify({ platform_commission_bps: bps, publisher_share_bps: 10000 - bps }))
  ]);
  return getCommissionSettings(env);
}
export async function ownerFinanceReport(url, env) {
  const from = String(url.searchParams.get("from") || "").slice(0, 10);
  const to = String(url.searchParams.get("to") || "").slice(0, 10);
  const validDate = value => !value || /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (!validDate(from) || !validDate(to) || (from && to && from > to)) return reply({ error: "Julat tarikh tidak sah." }, 400);
  const conditions = ["o.status IN ('paid','refunded')"];
  const bindings = [];
  if (from) { conditions.push("date(o.paid_at) >= date(?)"); bindings.push(from); }
  if (to) { conditions.push("date(o.paid_at) <= date(?)"); bindings.push(to); }
  const where = conditions.join(" AND ");
  const totals = await env.DB.prepare(
    "SELECT COUNT(DISTINCT o.id) AS order_count, COALESCE(SUM(CASE WHEN o.status='paid' THEN oi.unit_price_minor*oi.quantity ELSE 0 END),0) AS gross_book_sales_minor, COALESCE(SUM(CASE WHEN o.status='paid' THEN oi.publisher_share_minor ELSE 0 END),0) AS publisher_payable_minor, COALESCE(SUM(CASE WHEN o.status='paid' THEN oi.platform_share_minor ELSE 0 END),0) AS platform_commission_minor, COALESCE(SUM(CASE WHEN o.status='refunded' THEN oi.unit_price_minor*oi.quantity ELSE 0 END),0) AS refunded_book_sales_minor FROM commerce_orders o JOIN commerce_order_items oi ON oi.order_id=o.id WHERE " + where
  ).bind(...bindings).first();
  const publishers = await env.DB.prepare(
    "SELECT oi.publisher_email, COUNT(DISTINCT o.id) AS order_count, COALESCE(SUM(oi.unit_price_minor*oi.quantity),0) AS gross_sales_minor, COALESCE(SUM(oi.publisher_share_minor),0) AS payable_minor FROM commerce_order_items oi JOIN commerce_orders o ON o.id=oi.order_id WHERE o.status='paid' AND oi.publisher_email IS NOT NULL" + (from ? " AND date(o.paid_at)>=date(?)" : "") + (to ? " AND date(o.paid_at)<=date(?)" : "") + " GROUP BY oi.publisher_email ORDER BY payable_minor DESC"
  ).bind(...[...(from ? [from] : []), ...(to ? [to] : [])]).all();
  const platformOwned = await env.DB.prepare(
    "SELECT COALESCE(SUM(oi.platform_share_minor),0) AS platform_owned_sales_minor FROM commerce_order_items oi JOIN commerce_orders o ON o.id=oi.order_id WHERE o.status='paid' AND oi.publisher_email IS NULL" + (from ? " AND date(o.paid_at)>=date(?)" : "") + (to ? " AND date(o.paid_at)<=date(?)" : "")
  ).bind(...[...(from ? [from] : []), ...(to ? [to] : [])]).first();
  const settings = await env.DB.prepare("SELECT setting_value FROM system_settings WHERE setting_key='platform_commission_bps'").first();
  return reply({
    period: { from: from || null, to: to || null },
    summary: {
      order_count: Number(totals?.order_count || 0),
      gross_book_sales_minor: Number(totals?.gross_book_sales_minor || 0),
      publisher_payable_minor: Number(totals?.publisher_payable_minor || 0),
      platform_commission_minor: Number(totals?.platform_commission_minor || 0),
      platform_owned_sales_minor: Number(platformOwned?.platform_owned_sales_minor || 0),
      refunded_book_sales_minor: Number(totals?.refunded_book_sales_minor || 0)
    },
    platform_commission_bps: clampInt(settings?.setting_value, 0, 10000, 3000),
    publishers: publishers.results || [],
    note: "Komisen platform ialah hasil kasar platform, bukan keuntungan bersih. Kos operasi, caj gateway yang ditanggung platform, cukai dan bayaran balik perlu direkodkan berasingan."
  });
}
export async function publisherFinanceReport(url, env, publisherEmail) {
  const from = String(url.searchParams.get("from") || "").slice(0, 10);
  const to = String(url.searchParams.get("to") || "").slice(0, 10);
  const validDate = value => !value || /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (!validDate(from) || !validDate(to) || (from && to && from > to)) return reply({ error: "Julat tarikh tidak sah." }, 400);
  const clauses = ["o.status='paid'", "lower(oi.publisher_email)=lower(?)"];
  const bindings = [publisherEmail];
  if (from) { clauses.push("date(o.paid_at)>=date(?)"); bindings.push(from); }
  if (to) { clauses.push("date(o.paid_at)<=date(?)"); bindings.push(to); }
  const where = clauses.join(" AND ");
  const summary = await env.DB.prepare("SELECT COUNT(DISTINCT o.id) AS order_count, COALESCE(SUM(oi.unit_price_minor*oi.quantity),0) AS gross_sales_minor, COALESCE(SUM(oi.publisher_share_minor),0) AS earned_minor FROM commerce_order_items oi JOIN commerce_orders o ON o.id=oi.order_id WHERE " + where).bind(...bindings).first();
  const books = await env.DB.prepare("SELECT oi.book_id, oi.title_snapshot, SUM(oi.quantity) AS copies_sold, SUM(oi.unit_price_minor*oi.quantity) AS gross_sales_minor, SUM(oi.publisher_share_minor) AS earned_minor FROM commerce_order_items oi JOIN commerce_orders o ON o.id=oi.order_id WHERE " + where + " GROUP BY oi.book_id,oi.title_snapshot ORDER BY earned_minor DESC").bind(...bindings).all();
  return reply({ summary: { order_count: Number(summary?.order_count || 0), gross_sales_minor: Number(summary?.gross_sales_minor || 0), earned_minor: Number(summary?.earned_minor || 0) }, books: books.results || [] });
}
