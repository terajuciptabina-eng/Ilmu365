import { authenticateCustomer } from "./customer-auth.js";
const reply=(data,status=200)=>Response.json(data,{status,headers:{"cache-control":"no-store"}});
const clean=(v,n=180)=>String(v??"").trim().slice(0,n);
async function gatewayConfig(env, modeOverride = "") {
  const stored = modeOverride ? null : await env.DB.prepare("SELECT setting_value FROM system_settings WHERE setting_key='toyyibpay_mode'").first();
  const mode = String(modeOverride || stored?.setting_value || env.TOYYIBPAY_MODE || "").trim().toLowerCase();
  if (mode !== "sandbox" && mode !== "production") return { mode: "", secretKey: "", categoryCode: "", base: "" };
  const prefix = mode === "sandbox" ? "TOYYIBPAY_SANDBOX" : "TOYYIBPAY_PRODUCTION";
  return { mode, secretKey: String(env[prefix + "_SECRET_KEY"] || env.TOYYIBPAY_SECRET_KEY || ""), categoryCode: String(env[prefix + "_CATEGORY_CODE"] || env.TOYYIBPAY_CATEGORY_CODE || ""), base: mode === "sandbox" ? "https://dev.toyyibpay.com" : "https://toyyibpay.com" };
}
function categoryCodeDiagnostics(value) {
  const code = String(value ?? "").trim();
  const segmented = /^[a-z0-9]{8}(?:-[a-z0-9]{4}){3}-[a-z0-9]{8}$/i.test(code);
  return {
    category_code_length: code.length,
    category_code_looks_segmented: segmented,
    category_code_hint: segmented
      ? "Kod ini berbentuk kod bersegmen 32 aksara dengan tanda sempang. Contoh rasmi ToyyibPay menunjukkan Category Code alfanumerik pendek tanpa tanda sempang; semak nilai tepat pada lajur Category Code dalam portal ToyyibPay. Jangan gunakan Bill Code, ID rekod atau Secret Key."
      : ""
  };
}
async function toyPost(path,fields,env,modeOverride=""){const config=await gatewayConfig(env,modeOverride);if(!config.base||!config.secretKey||!config.categoryCode)throw new Error("TOYYIBPAY_CONFIGURATION_MISSING");const form=new URLSearchParams(fields);const response=await fetch(config.base+"/index.php/api/"+path,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:form.toString()});const raw=await response.text();let data=null;try{data=JSON.parse(raw)}catch{}if(!response.ok)throw new Error("TOYYIBPAY_HTTP_"+response.status);if(data===null){const safe=raw.replaceAll(String(config.secretKey||""),"[REDACTED]").replaceAll(String(config.categoryCode||""),"[REDACTED]").trim().slice(0,180);throw new Error("TOYYIBPAY_TEXT_RESPONSE: "+(safe||"EMPTY_RESPONSE"))}return data}
async function settle(orderId,billCode,env){const order=await env.DB.prepare("SELECT * FROM commerce_orders WHERE id=? AND bill_code=?").bind(orderId,billCode).first();if(!order)return {paid:false,error:"Pesanan atau bil tidak sepadan."};if(order.status==="paid")return {paid:true,orderId,billCode,already_paid:true};if(!order.customer_id)return {paid:false,error:"Pesanan tidak terikat kepada akaun pelanggan."};if(order.status!=="pending")return {paid:false,error:"Pesanan ini tidak lagi boleh diselesaikan."};const config=await gatewayConfig(env,order.payment_mode);const transactions=await toyPost("getBillTransactions",{userSecretKey:config.secretKey,billCode},env,order.payment_mode);if(!Array.isArray(transactions))return {paid:false};const success=transactions.find(t=>{const status=String(t.billpaymentStatus??t.status??t.status_id??"");const amount=Number(t.billpaymentAmount??t.amount??0);const amountOk=amount===Number(order.subtotal_minor)||Math.round(amount*100)===Number(order.subtotal_minor);const ref=String(t.order_id??t.orderId??t.externalReferenceNo??"");return (status==="1"||["success","successful"].includes(status.toLowerCase()))&&amountOk&&(!ref||ref===orderId)});if(!success)return {paid:false,orderId,billCode};const ref=clean(success.billpaymentInvoiceNo??success.refno??success.transaction_id??"",120);const now=new Date().toISOString();await env.DB.batch([env.DB.prepare("UPDATE commerce_orders SET status='paid',payment_reference=?,paid_at=?,updated_at=? WHERE id=? AND bill_code=? AND status='pending'").bind(ref,now,now,orderId,billCode),env.DB.prepare("INSERT OR IGNORE INTO commerce_entitlements(id,order_id,customer_email,book_id,customer_id) SELECT lower(hex(randomblob(16))),oi.order_id,o.customer_email,oi.book_id,o.customer_id FROM commerce_order_items oi JOIN commerce_orders o ON o.id=oi.order_id WHERE oi.order_id=? AND o.status='paid' AND o.customer_id IS NOT NULL").bind(orderId)]);const confirmed=await env.DB.prepare("SELECT status FROM commerce_orders WHERE id=? AND bill_code=?").bind(orderId,billCode).first();return {paid:confirmed?.status==="paid",orderId,billCode}}

export async function checkToyyibPayGateway(env) {
  if (!gatewayConfig(env).secretKey || !gatewayConfig(env).categoryCode) return reply({ configured: false, error: "Gateway credentials atau category code tiada." }, 503);
  try {
    const result = await toyPost("getCategoryDetails", { userSecretKey: gatewayConfig(env).secretKey, categoryCode: gatewayConfig(env).categoryCode }, env);
    const category = Array.isArray(result) ? result[0] : result;
    if (category?.status === "error" || category?.status === "failed") throw new Error("TOYYIBPAY_CATEGORY_ERROR: " + clean(category.msg ?? category.result ?? "CATEGORY_LOOKUP_FAILED", 140));
    if (Array.isArray(result) && result.length === 0) {
      return reply({ configured: true, category: "not_found", classification: "category_code_not_found_or_wrong_environment", category_code: clean(gatewayConfig(env).categoryCode, 32), ...categoryCodeDiagnostics(gatewayConfig(env).categoryCode), response_shape: "empty_array", diagnostic: "ToyyibPay memulangkan senarai kategori kosong. Semak category code dan pastikan ia daripada akaun/persekitaran live yang sama dengan Secret Key." }, 502);
    }
    if (!category || typeof category !== "object") {
      const responseType = result === null ? "null" : Array.isArray(result) ? "array" : typeof result;
      return reply({ configured: true, category: "unverified", classification: "unexpected_response_shape", category_code: clean(gatewayConfig(env).categoryCode, 32), ...categoryCodeDiagnostics(gatewayConfig(env).categoryCode), response_shape: responseType, diagnostic: "Respons getCategoryDetails tidak mengandungi rekod kategori yang boleh dibaca." }, 502);
    }
    const categoryName = clean(category.categoryName ?? category.CategoryName ?? "", 80);
    const status = clean(category.categoryStatus ?? category.CategoryStatus ?? category.status ?? "", 24);
    const normalizedStatus = status.toLowerCase();
    const codeReturned = clean(category.categoryCode ?? category.CategoryCode ?? "", 32);
    const responseKeys = Object.keys(category).filter(key => /^(category(name|status|code|description)|Category(Name|Status|Code|Description))$/.test(key));
    if (!status) {
      const hasNameField = Object.hasOwn(category, "categoryName") || Object.hasOwn(category, "CategoryName");
      const classification = hasNameField && categoryName ? "category_status_unavailable" : "category_metadata_incomplete";
      return reply({
        configured: true,
        category: "unverified",
        classification,
        category_code: clean(gatewayConfig(env).categoryCode, 32), ...categoryCodeDiagnostics(gatewayConfig(env).categoryCode),
        category_name: categoryName,
        category_status: "",
        response_shape: Array.isArray(result) ? "array_with_record" : "object",
        response_keys: responseKeys,
        diagnostic: categoryName
          ? "ToyyibPay memulangkan nama kategori tetapi tidak memulangkan status. Kategori belum boleh disahkan aktif; semak respons API bagi persekitaran dan akaun ini."
          : "ToyyibPay memulangkan medan CategoryName tetapi nilainya kosong dan status kategori tiada. Rekod kategori belum dapat disahkan; semak padanan category code, Secret Key dan persekitaran."
      }, 502);
    }
    if (codeReturned && codeReturned !== String(gatewayConfig(env).categoryCode)) {
      return reply({ configured: true, category: "not_found", classification: "returned_category_code_mismatch", category_code: clean(gatewayConfig(env).categoryCode, 32), ...categoryCodeDiagnostics(gatewayConfig(env).categoryCode), returned_category_code: codeReturned, category_name: categoryName, category_status: status, response_shape: "object" }, 502);
    }
    const active = status === "1" || normalizedStatus === "active";
    const inactive = status === "0" || normalizedStatus === "inactive";
    return reply({ configured: true, category: active ? "active" : inactive ? "inactive" : "returned", classification: active ? "category_active" : inactive ? "category_inactive" : "category_status_unrecognized", category_code: clean(gatewayConfig(env).categoryCode, 32), ...categoryCodeDiagnostics(gatewayConfig(env).categoryCode), category_name: categoryName, category_status: status, response_shape: Array.isArray(result) ? "array_with_record" : "object", response_keys: Object.keys(category).filter(key => /^(category(name|status|code|description)|Category(Name|Status|Code|Description))$/.test(key)), checked_at: new Date().toISOString(), ...(active || inactive ? {} : { diagnostic: "ToyyibPay memulangkan rekod kategori tetapi statusnya tidak dikenali." }) });
  } catch (error) {
    const diagnostic = clean(error?.message ?? "UNKNOWN", 220);
    let classification = "provider_error";
    if (diagnostic.includes("KEY-DID-NOT-EXIST")) classification = "key_invalid_or_account_inactive";
    else if (diagnostic.includes("CATEGORY-NOT-MATCH")) classification = "category_not_owned_by_key_or_wrong_environment";
    else if (diagnostic.includes("CATEGORY-IS-INACTIVE")) classification = "category_inactive";
    else if (diagnostic.includes("EMPTY_RESPONSE")) classification = "empty_provider_response";
    console.error("ILMU365 ToyyibPay category check failed", { classification, diagnostic });
    return reply({ configured: true, category: "check_failed", classification, diagnostic, checked_at: new Date().toISOString() }, 502);
  }
}

export async function reconcilePaymentOrder(orderId, env) {
  const order = await env.DB.prepare("SELECT id, bill_code, status, subtotal_minor, payment_reference FROM commerce_orders WHERE id = ?").bind(orderId).first();
  if (!order) return reply({ error: "Pesanan tidak ditemui." }, 404);
  if (!order.bill_code) return reply({ error: "Pesanan belum mempunyai Bill Code ToyyibPay." }, 409);
  if (!gatewayConfig(env).secretKey) return reply({ error: "Gateway pembayaran belum dikonfigurasi." }, 503);
  const transactions = await toyPost("getBillTransactions", { userSecretKey: gatewayConfig(env).secretKey, billCode: order.bill_code }, env);
  if (!Array.isArray(transactions)) return reply({ error: "Respons transaksi ToyyibPay tidak sah." }, 502);
  const records = transactions.map((transaction) => {
    const status = String(transaction.billpaymentStatus ?? transaction.status ?? transaction.status_id ?? "");
    const amount = Number(transaction.billpaymentAmount ?? transaction.amount ?? 0);
    const amountMinor = Number.isFinite(amount) ? (Number.isInteger(amount) && amount >= 100 ? amount : Math.round(amount * 100)) : null;
    const reference = clean(transaction.billpaymentInvoiceNo ?? transaction.refno ?? transaction.transaction_id ?? "", 120);
    const successful = status === "1" || ["success", "successful"].includes(status.toLowerCase());
    return { status: clean(status, 40), successful, amount_minor: amountMinor, reference };
  });
  const matching = records.filter(record => record.successful && record.amount_minor === Number(order.subtotal_minor));
  const gatewayPaid = matching.length > 0;
  const referenceMatches = !order.payment_reference || matching.some(record => record.reference === order.payment_reference);
  let reconciliation = "no_successful_transaction";
  if (gatewayPaid && order.status === "paid" && !referenceMatches) reconciliation = "reference_mismatch";
  else if (gatewayPaid && order.status === "paid") reconciliation = "matched";
  else if (gatewayPaid && order.status !== "paid") reconciliation = "gateway_paid_database_unsettled";
  else if (!gatewayPaid && order.status === "paid") reconciliation = "database_paid_gateway_unconfirmed";
  return reply({
    order_id: order.id, database_status: order.status, expected_amount_minor: Number(order.subtotal_minor),
    gateway_transaction_count: records.length, successful_matching_transactions: matching.length,
    gateway_paid: gatewayPaid, reconciliation, checked_at: new Date().toISOString(),
    transactions: records.map(({status,successful,amount_minor,reference}) => ({status,successful,amount_minor,reference}))
  });
}

export async function paymentRoute(request,url,env){const path=url.pathname;
const stagingMock=env.ILMU365_ENVIRONMENT==="staging"&&env.STAGING_PAYMENT_MODE==="mock";
if(path==="/api/payments/test/settle"&&request.method==="POST"){
 if(!stagingMock)return reply({error:"Simulasi pembayaran hanya tersedia pada staging."},404);
 const customer=await authenticateCustomer(request,env);if(!customer)return reply({error:"Log masuk pelanggan diperlukan."},401);
 const body=await request.json().catch(()=>({}));const orderId=clean(body.order_id,40),billCode=clean(body.bill_code,80),status=clean(body.status,16);
 if(!orderId||!billCode||!["success","failed"].includes(status))return reply({error:"Maklumat simulasi tidak sah."},400);
 const order=await env.DB.prepare("SELECT id,customer_id,customer_email,subtotal_minor,status,bill_code FROM commerce_orders WHERE id=? AND bill_code=? AND customer_id=?").bind(orderId,billCode,customer.id).first();
 if(!order)return reply({error:"Pesanan tidak ditemui untuk akaun ini."},404);
 if(order.status==="paid")return reply({paid:true,already_paid:true,order_id:orderId,status:"paid"});
 if(order.status!=="pending")return reply({paid:false,error:"Pesanan tidak lagi menunggu pembayaran.",status:order.status},409);
 const now=new Date().toISOString();
 if(status==="failed"){
  await env.DB.prepare("UPDATE commerce_orders SET status='failed',payment_reference=?,updated_at=? WHERE id=? AND customer_id=? AND status='pending'").bind("SIM-FAILED-"+orderId,now,orderId,customer.id).run();
  return reply({paid:false,status:"failed",order_id:orderId,simulated:true});
 }
 await env.DB.batch([
  env.DB.prepare("UPDATE commerce_orders SET status='paid',payment_reference=?,paid_at=?,updated_at=? WHERE id=? AND customer_id=? AND status='pending'").bind("SIM-SUCCESS-"+orderId,now,now,orderId,customer.id),
  env.DB.prepare("INSERT OR IGNORE INTO commerce_entitlements(id,order_id,customer_email,book_id,customer_id) SELECT lower(hex(randomblob(16))),oi.order_id,o.customer_email,oi.book_id,o.customer_id FROM commerce_order_items oi JOIN commerce_orders o ON o.id=oi.order_id WHERE oi.order_id=? AND o.customer_id=? AND o.status='paid'").bind(orderId,customer.id)
 ]);
 const confirmed=await env.DB.prepare("SELECT status FROM commerce_orders WHERE id=? AND customer_id=?").bind(orderId,customer.id).first();
 return reply({paid:confirmed?.status==="paid",status:confirmed?.status||"unknown",order_id:orderId,simulated:true});
}
if(path==="/api/payments/create"&&request.method==="POST"){const customer=await authenticateCustomer(request,env);if(!customer)return reply({error:"Log masuk pelanggan diperlukan sebelum checkout."},401);const paymentMode=gatewayConfig(env).mode;if(!stagingMock&&!["sandbox","production"].includes(paymentMode))return reply({error:"Mod pembayaran ToyyibPay belum ditetapkan. Tetapkan sandbox atau production secara eksplisit."},503);if(!stagingMock&&(!gatewayConfig(env).secretKey||!gatewayConfig(env).categoryCode))return reply({error:"Gateway pembayaran belum dikonfigurasi."},503);const body=await request.json();const name=clean(customer.display_name,120),email=clean(customer.email,180).toLowerCase(),submittedPhone=clean(body.phone,32),phone=clean(customer.phone||submittedPhone,32),ids=Array.isArray(body.book_ids)?[...new Set(body.book_ids.map(v=>clean(v,80)))].slice(0,20):[];if(name.length<2||!/^\+?[0-9 ()-]{8,32}$/.test(phone)||!ids.length)return reply({error:"Nombor telefon yang sah dan senarai buku diperlukan."},400);if(!customer.phone){await env.DB.prepare("UPDATE customers SET phone=? WHERE id=? AND (phone IS NULL OR phone='')").bind(phone,customer.id).run();}const marks=ids.map(()=>"?").join(",");const found=await env.DB.prepare("SELECT b.id,b.title,b.price_minor,b.price_set,b.status,CASE WHEN b.rights_confirmed=1 OR EXISTS (SELECT 1 FROM admin_audit aa WHERE aa.resource_type='book' AND aa.resource_id=b.id AND aa.action='book.god_mode_override' AND aa.details_json LIKE '%to_status%published%') THEN 1 ELSE 0 END AS rights_confirmed,b.private_ebook_key FROM books b WHERE b.id IN ("+marks+")").bind(...ids).all();if(found.results.length!==ids.length)return reply({error:"Satu atau lebih buku tidak ditemui."},404);if(found.results.some(b=>b.status!=="published"||Number(b.rights_confirmed)!==1||!b.private_ebook_key||Number(b.price_set)!==1||Number(b.price_minor)<=0))return reply({error:"Satu atau lebih buku tidak tersedia untuk pembelian."},422);if(!env.EBOOKS_BUCKET)return reply({error:"Storan e-buku peribadi belum tersedia."},503);const objects=await Promise.all(found.results.map(b=>env.EBOOKS_BUCKET.head(b.private_ebook_key)));if(objects.some(object=>!object))return reply({error:"Fail e-buku tidak ditemui dalam storan peribadi. Sila hubungi penerbit."},422);const total=found.results.reduce((sum,b)=>sum+Number(b.price_minor),0);if(!Number.isSafeInteger(total)||total<=0)return reply({error:"Jumlah pembelian tidak sah."},422);const orderId=crypto.randomUUID().replace(/-/g,"").slice(0,24),now=new Date().toISOString();await env.DB.prepare("INSERT INTO commerce_orders(id,customer_id,customer_name,customer_email,customer_phone,subtotal_minor,status,created_at,updated_at) VALUES(?,?,?,?,?,?,'pending',?,?)").bind(orderId,customer.id,name,customer.email,phone,total,now,now).run();for(const book of found.results)await env.DB.prepare("INSERT INTO commerce_order_items(id,order_id,book_id,title_snapshot,unit_price_minor) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),orderId,book.id,book.title,book.price_minor).run();try{if(stagingMock){const billCode="TEST-"+orderId;await env.DB.prepare("UPDATE commerce_orders SET bill_code=?,updated_at=? WHERE id=? AND status='pending'").bind(billCode,new Date().toISOString(),orderId).run();return reply({success:true,simulated:true,order_id:orderId,bill_code:billCode,payment_url:url.origin+"/__staging?order_id="+encodeURIComponent(orderId)+"&bill_code="+encodeURIComponent(billCode),amount_minor:total,currency:"MYR"});}const base=gatewayConfig(env).base;const result=await toyPost("createBill",{userSecretKey:gatewayConfig(env).secretKey,categoryCode:gatewayConfig(env).categoryCode,billName:clean(found.results.length===1?found.results[0].title:"Pembelian "+found.results.length+" e-buku ILMU365",30),billDescription:clean("Pembelian: "+found.results.map(book=>book.title).join(", "),100),billPriceSetting:"1",billPayorInfo:"1",billAmount:String(total),billReturnUrl:"https://ilmu365.hellogomogie.com/payment-return.html?order_id="+orderId,billCallbackUrl:url.origin+"/api/payments/callback",billExternalReferenceNo:orderId,billTo:name,billEmail:email,billPhone:phone,billContentEmail:"0",billChargeToCustomer:"0",billExpiryDays:"3"},env);if(!Array.isArray(result)||!result[0]?.BillCode){const providerMessage=Array.isArray(result)?result[0]?.msg:result?.msg??result?.result??result;const diagnostic=typeof providerMessage==="string"?providerMessage:"INVALID_CREATE_BILL_RESPONSE";throw new Error("TOYYIBPAY_CREATE_BILL_REJECTED: "+clean(diagnostic,180))}const billCode=String(result[0].BillCode);await env.DB.prepare("UPDATE commerce_orders SET bill_code=?,updated_at=? WHERE id=? AND status='pending'").bind(billCode,new Date().toISOString(),orderId).run();return reply({success:true,order_id:orderId,bill_code:billCode,payment_url:base+"/"+encodeURIComponent(billCode),amount_minor:total,currency:"MYR"})}catch(error){await env.DB.prepare("UPDATE commerce_orders SET status='failed',updated_at=? WHERE id=? AND status='pending'").bind(new Date().toISOString(),orderId).run();console.error("ILMU365 ToyyibPay create bill failed",{diagnostic:clean(error?.message??"UNKNOWN",220)});return reply({error:"Bil pembayaran tidak dapat dijana. Sila cuba lagi."},502)}}
if(path==="/api/payments/verify"&&request.method==="POST"){const body=await request.json();const orderId=clean(body.order_id,40),billCode=clean(body.bill_code,80);if(!orderId||!billCode)return reply({error:"Maklumat pesanan tidak lengkap."},400);if(!gatewayConfig(env).secretKey)return reply({error:"Gateway pembayaran belum dikonfigurasi."},503);try{return reply(await settle(orderId,billCode,env))}catch(error){console.error("ILMU365 payment verification failed",error);return reply({paid:false,error:"Pengesahan transaksi belum berjaya. Cuba semula sebentar lagi."},502)}}
if(path==="/api/payments/callback"&&request.method==="POST"){if(!gatewayConfig(env).secretKey)return reply({error:"Gateway pembayaran belum dikonfigurasi."},503);const form=await request.formData();const orderId=clean(form.get("order_id"),40),billCode=clean(form.get("billcode"),80);if(!orderId||!billCode)return reply({error:"Callback tidak lengkap."},400);try{const result=await settle(orderId,billCode,env);return reply({success:true,paid:result.paid===true})}catch(error){console.error("ILMU365 payment callback verification failed",error);return reply({success:false},502)}}
return null}
