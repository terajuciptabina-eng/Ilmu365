import { authenticateCustomer } from "./customer-auth.js";
import { queuePaidOrderNotifications } from "./transactional-email.js";
const reply=(data,status=200)=>Response.json(data,{status,headers:{"cache-control":"no-store"}});
const clean=(v,n=180)=>String(v??"").trim().slice(0,n);
function gatewayConfig(env, modeOverride) {
  const mode = String(modeOverride || env.TOYYIBPAY_MODE || "").trim().toLowerCase();
  if (!["sandbox", "production"].includes(mode)) return { mode: "", secretKey: "", categoryCode: "", base: "" };
  const prefix = mode === "sandbox" ? "TOYYIBPAY_SANDBOX" : "TOYYIBPAY_PRODUCTION";
  const legacyAllowed = String(env.TOYYIBPAY_MODE || "").trim().toLowerCase() === mode;
  return { mode, secretKey: String(env[prefix + "_SECRET_KEY"] || (legacyAllowed ? env.TOYYIBPAY_SECRET_KEY : "") || ""), categoryCode: String(env[prefix + "_CATEGORY_CODE"] || (legacyAllowed ? env.TOYYIBPAY_CATEGORY_CODE : "") || ""), base: mode === "sandbox" ? "https://dev.toyyibpay.com" : "https://toyyibpay.com" };
}
async function activePaymentConfig(env) {
  const row = await env.DB.prepare("SELECT setting_value FROM system_settings WHERE setting_key='toyyibpay_mode'").first();
  const mode = String(row?.setting_value || "sandbox");
  const config = gatewayConfig(env, mode);
  return { ...config, configured: Boolean(config.secretKey && config.categoryCode) };
}
export async function getPaymentModeSettings(env) {
  const active = await activePaymentConfig(env);
  const sandbox = gatewayConfig(env, "sandbox");
  const production = gatewayConfig(env, "production");
  return reply({ mode: active.mode, sandbox_ready: Boolean(sandbox.secretKey && sandbox.categoryCode), production_ready: Boolean(production.secretKey && production.categoryCode) });
}
export async function updatePaymentModeSettings(request, env, actor) {
  const body = await request.json().catch(() => ({}));
  const mode = String(body.mode || "").trim().toLowerCase();
  if (!["sandbox", "production"].includes(mode)) return reply({ error: "Mod pembayaran tidak sah." }, 400);
  const config = gatewayConfig(env, mode);
  if (!config.secretKey || !config.categoryCode) return reply({ error: "Credential dan Category Code untuk mod " + mode + " belum lengkap. Mod tidak ditukar." }, 503);
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE system_settings SET setting_value=?, updated_by=?, updated_at=? WHERE setting_key='toyyibpay_mode'").bind(mode, actor, now),
    env.DB.prepare("INSERT INTO admin_audit (id,actor_email,action,resource_type,resource_id,details_json) VALUES (?,?,?,?,?,?)").bind(crypto.randomUUID(), actor, "payment.mode_changed", "payment_gateway", "toyyibpay", JSON.stringify({ mode, updated_at: now }))
  ]);
  return reply({ success: true, mode });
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
async function toyPost(path,fields,env,config=gatewayConfig(env)){if(!config.base||!config.secretKey)throw new Error("TOYYIBPAY_CONFIGURATION_MISSING");const form=new URLSearchParams(fields);const response=await fetch(config.base+"/index.php/api/"+path,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:form.toString()});const raw=await response.text();let data=null;try{data=JSON.parse(raw)}catch{}if(!response.ok)throw new Error("TOYYIBPAY_HTTP_"+response.status);if(data===null){const safe=raw.replaceAll(String(config.secretKey||""),"[REDACTED]").replaceAll(String(config.categoryCode||""),"[REDACTED]").trim().slice(0,180);throw new Error("TOYYIBPAY_TEXT_RESPONSE: "+(safe||"EMPTY_RESPONSE"))}return data}
function transactionMatchesOrder(transaction, order) {
  const status = String(transaction.billpaymentStatus ?? transaction.status ?? transaction.status_id ?? "");
  if (!(status === "1" || ["success", "successful"].includes(status.toLowerCase()))) return false;
  const rawAmount = Number(transaction.billpaymentAmount ?? transaction.amount ?? NaN);
  if (!Number.isFinite(rawAmount)) return false;
  const grossMinor = Number.isInteger(rawAmount) && rawAmount >= 100 ? rawAmount : Math.round(rawAmount * 100);
  const expectedMinor = Number(order.subtotal_minor);
  let amountMatches = grossMinor === expectedMinor;
  // ToyyibPay reports the customer-paid total in billpaymentAmount when the
  // FPX fee is charged to the customer. In that case transactionCharge is
  // included in the gross amount and must be excluded before matching the bill.
  const fee = Number(transaction.transactionCharge ?? NaN);
  const chargeOn = String(transaction.chargeOn ?? "").trim().toLowerCase();
  if (!amountMatches && Number.isFinite(fee) && fee >= 0 && chargeOn === "amount") {
    const feeMinor = Math.round(fee * 100);
    amountMatches = grossMinor - feeMinor === expectedMinor;
  }
  if (!amountMatches) return false;
  const externalReference = String(transaction.billExternalReferenceNo ?? transaction.order_id ?? transaction.orderId ?? transaction.externalReferenceNo ?? "");
  return !externalReference || externalReference === String(order.id);
}
async function settle(orderId,billCode,env){
  const order=await env.DB.prepare("SELECT * FROM commerce_orders WHERE id=? AND bill_code=?").bind(orderId,billCode).first();
  if(!order)return {paid:false,error:"Pesanan atau bil tidak sepadan."};
  if(order.status==="paid"){
    try{await queuePaidOrderNotifications(orderId,env);}catch(error){console.error("ILMU365 email notification enqueue failed",orderId,error?.message||"unknown");}
    return {paid:true,orderId,billCode,already_paid:true};
  }
  if(!order.customer_id)return {paid:false,error:"Pesanan tidak terikat kepada akaun pelanggan."};
  if(order.status!=="pending")return {paid:false,error:"Pesanan ini tidak lagi boleh diselesaikan."};
  const config=gatewayConfig(env,order.payment_mode||env.TOYYIBPAY_MODE);
  if(!config.secretKey||!config.categoryCode)return {paid:false,error:"Gateway bagi mod asal pesanan ini belum dikonfigurasi."};
  const transactions=await toyPost("getBillTransactions",{userSecretKey:config.secretKey,billCode},env,config);
  if(!Array.isArray(transactions))return {paid:false};
  const success=transactions.find(t=>transactionMatchesOrder(t,order));
  if(!success)return {paid:false,orderId,billCode};
  const ref=clean(success.billpaymentInvoiceNo??success.refno??success.transaction_id??"",120);
  const now=new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE commerce_orders SET status='paid',payment_reference=?,paid_at=?,updated_at=? WHERE id=? AND bill_code=? AND status='pending'").bind(ref,now,now,orderId,billCode),
    env.DB.prepare("INSERT OR IGNORE INTO commerce_entitlements(id,order_id,customer_email,book_id,customer_id) SELECT lower(hex(randomblob(16))),oi.order_id,o.customer_email,oi.book_id,o.customer_id FROM commerce_order_items oi JOIN commerce_orders o ON o.id=oi.order_id WHERE oi.order_id=? AND o.status='paid' AND o.customer_id IS NOT NULL").bind(orderId)
  ]);
  const confirmed=await env.DB.prepare("SELECT status FROM commerce_orders WHERE id=? AND bill_code=?").bind(orderId,billCode).first();
  if(confirmed?.status==="paid"){
    try {
      const rawPaidAmount = Number(success.billpaymentAmount ?? success.amount ?? NaN);
      const paidTotalMinor = Number.isFinite(rawPaidAmount)
        ? (Number.isInteger(rawPaidAmount) && rawPaidAmount >= 100 ? rawPaidAmount : Math.round(rawPaidAmount * 100))
        : Number(order.subtotal_minor || 0);
      const rawFee = Number(success.transactionCharge ?? NaN);
      const paymentFeeMinor = Number.isFinite(rawFee) && rawFee >= 0 ? Math.round(rawFee * 100) : 0;
      await queuePaidOrderNotifications(orderId, env, {
        paid_total_minor: paidTotalMinor,
        payment_fee_minor: paymentFeeMinor
      });
    } catch(error) {
      console.error("ILMU365 email notification enqueue failed",orderId,error?.message||"unknown");
    }
  }
  return {paid:confirmed?.status==="paid",orderId,billCode};
}

export async function settleAdminPaymentOrder(orderId, env) {
  const order = await env.DB.prepare("SELECT bill_code FROM commerce_orders WHERE id = ?").bind(orderId).first();
  if (!order) return reply({ error: "Pesanan tidak ditemui." }, 404);
  if (!order.bill_code) return reply({ error: "Pesanan belum mempunyai Bill Code ToyyibPay." }, 409);
  const result = await settle(orderId, order.bill_code, env);
  return reply(result, result.error ? 409 : 200);
}

export async function checkToyyibPayGateway(env) {
  const config = await activePaymentConfig(env);
  if (!config.secretKey || !config.categoryCode) return reply({ configured: false, mode: config.mode, error: "Gateway credentials atau category code bagi mod aktif tiada." }, 503);
  try {
    const result = await toyPost("getCategoryDetails", { userSecretKey: config.secretKey, categoryCode: config.categoryCode }, env, config);
    const category = Array.isArray(result) ? result[0] : result;
    if (category?.status === "error" || category?.status === "failed") throw new Error("TOYYIBPAY_CATEGORY_ERROR: " + clean(category.msg ?? category.result ?? "CATEGORY_LOOKUP_FAILED", 140));
    if (Array.isArray(result) && result.length === 0) {
      return reply({ configured: true, category: "not_found", classification: "category_code_not_found_or_wrong_environment", category_code: clean(config.categoryCode, 32), ...categoryCodeDiagnostics(config.categoryCode), response_shape: "empty_array", diagnostic: "ToyyibPay memulangkan senarai kategori kosong. Semak category code dan pastikan ia daripada akaun/persekitaran live yang sama dengan Secret Key." }, 502);
    }
    if (!category || typeof category !== "object") {
      const responseType = result === null ? "null" : Array.isArray(result) ? "array" : typeof result;
      return reply({ configured: true, category: "unverified", classification: "unexpected_response_shape", category_code: clean(config.categoryCode, 32), ...categoryCodeDiagnostics(config.categoryCode), response_shape: responseType, diagnostic: "Respons getCategoryDetails tidak mengandungi rekod kategori yang boleh dibaca." }, 502);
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
        category_code: clean(config.categoryCode, 32), ...categoryCodeDiagnostics(config.categoryCode),
        category_name: categoryName,
        category_status: "",
        response_shape: Array.isArray(result) ? "array_with_record" : "object",
        response_keys: responseKeys,
        diagnostic: categoryName
          ? "ToyyibPay memulangkan nama kategori tetapi tidak memulangkan status. Kategori belum boleh disahkan aktif; semak respons API bagi persekitaran dan akaun ini."
          : "ToyyibPay memulangkan medan CategoryName tetapi nilainya kosong dan status kategori tiada. Rekod kategori belum dapat disahkan; semak padanan category code, Secret Key dan persekitaran."
      }, 502);
    }
    if (codeReturned && codeReturned !== String(config.categoryCode)) {
      return reply({ configured: true, category: "not_found", classification: "returned_category_code_mismatch", category_code: clean(config.categoryCode, 32), ...categoryCodeDiagnostics(config.categoryCode), returned_category_code: codeReturned, category_name: categoryName, category_status: status, response_shape: "object" }, 502);
    }
    const active = status === "1" || normalizedStatus === "active";
    const inactive = status === "0" || normalizedStatus === "inactive";
    return reply({ configured: true, category: active ? "active" : inactive ? "inactive" : "returned", classification: active ? "category_active" : inactive ? "category_inactive" : "category_status_unrecognized", category_code: clean(config.categoryCode, 32), ...categoryCodeDiagnostics(config.categoryCode), category_name: categoryName, category_status: status, response_shape: Array.isArray(result) ? "array_with_record" : "object", response_keys: Object.keys(category).filter(key => /^(category(name|status|code|description)|Category(Name|Status|Code|Description))$/.test(key)), checked_at: new Date().toISOString(), ...(active || inactive ? {} : { diagnostic: "ToyyibPay memulangkan rekod kategori tetapi statusnya tidak dikenali." }) });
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
  const order = await env.DB.prepare("SELECT id, bill_code, status, subtotal_minor, payment_reference, payment_mode FROM commerce_orders WHERE id = ?").bind(orderId).first();
  if (!order) return reply({ error: "Pesanan tidak ditemui." }, 404);
  if (!order.bill_code) return reply({ error: "Pesanan belum mempunyai Bill Code ToyyibPay." }, 409);
  const config = gatewayConfig(env, order.payment_mode || env.TOYYIBPAY_MODE);
  if (!config.secretKey || !config.categoryCode) return reply({ error: "Gateway bagi mod asal pesanan ini belum dikonfigurasi." }, 503);
  const transactions = await toyPost("getBillTransactions", { userSecretKey: config.secretKey, billCode: order.bill_code }, env, config);
  if (!Array.isArray(transactions)) return reply({ error: "Respons transaksi ToyyibPay tidak sah." }, 502);
  const records = transactions.map((transaction) => {
    const status = String(transaction.billpaymentStatus ?? transaction.status ?? transaction.status_id ?? "");
    const amount = Number(transaction.billpaymentAmount ?? transaction.amount ?? NaN);
    const amountMinor = Number.isFinite(amount) ? (Number.isInteger(amount) && amount >= 100 ? amount : Math.round(amount * 100)) : null;
    const fee = Number(transaction.transactionCharge ?? NaN);
    const feeMinor = Number.isFinite(fee) && fee >= 0 ? Math.round(fee * 100) : null;
    const chargeOn = clean(transaction.chargeOn ?? "", 24);
    const reference = clean(transaction.billpaymentInvoiceNo ?? transaction.refno ?? transaction.transaction_id ?? "", 120);
    const externalReference = clean(transaction.billExternalReferenceNo ?? transaction.order_id ?? transaction.orderId ?? transaction.externalReferenceNo ?? "", 80);
    const successful = status === "1" || ["success", "successful"].includes(status.toLowerCase());
    return { status: clean(status, 40), successful, amount_minor: amountMinor, transaction_fee_minor: feeMinor, charge_on: chargeOn, reference, external_reference: externalReference, amount_matches: transactionMatchesOrder(transaction, order) };
  });
  const matching = records.filter(record => record.amount_matches);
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
    transactions: records.map(({status,successful,amount_minor,transaction_fee_minor,charge_on,reference,external_reference,amount_matches}) => ({status,successful,amount_minor,transaction_fee_minor,charge_on,reference,external_reference,amount_matches}))
  });
}

export async function paymentRoute(request,url,env){
  const path=url.pathname;
  if(path==="/api/payments/create"&&request.method==="POST"){
    const customer=await authenticateCustomer(request,env);
    if(!customer)return reply({error:"Log masuk pelanggan diperlukan sebelum checkout."},401);
    const body=await request.json();
    const name=clean(customer.display_name,120);
    const email=clean(customer.email,180).toLowerCase();
    const submittedPhone=clean(body.phone,32);
    const phone=clean(customer.phone||submittedPhone,32);
    const submittedIds=Array.isArray(body.book_ids)?body.book_ids.map(v=>clean(v,80)):[];
    const ids=submittedIds.slice(0,20);
    if(name.length<2||!ids.length||submittedIds.length>20||ids.some(id=>!id)||new Set(ids).size!==ids.length)return reply({error:"Senarai buku tidak sah. Setiap judul hanya boleh dimasukkan sekali."},400);
    const marks=ids.map(()=>"?").join(",");
    const found=await env.DB.prepare("SELECT b.id,b.title,b.price_minor,b.price_set,b.status,b.publisher_email,CASE WHEN b.rights_confirmed=1 OR EXISTS (SELECT 1 FROM admin_audit aa WHERE aa.resource_type='book' AND aa.resource_id=b.id AND aa.action='book.god_mode_override' AND aa.details_json LIKE '%to_status%published%') THEN 1 ELSE 0 END AS rights_confirmed,b.private_ebook_key FROM books b WHERE b.id IN ("+marks+")").bind(...ids).all();
    if(found.results.length!==ids.length)return reply({error:"Satu atau lebih buku tidak ditemui."},404);
    if(found.results.some(b=>b.status!=="published"||Number(b.rights_confirmed)!==1||!b.private_ebook_key||Number(b.price_set)!==1||!Number.isSafeInteger(Number(b.price_minor))||Number(b.price_minor)<0))return reply({error:"Satu atau lebih buku tidak tersedia."},422);
    const freeBooks=found.results.filter(book=>Number(book.price_minor)===0);
    const paidBooks=found.results.filter(book=>Number(book.price_minor)>0);
    const paidTotal=paidBooks.reduce((sum,book)=>sum+Number(book.price_minor),0);
    if(!Number.isSafeInteger(paidTotal)||paidTotal<0)return reply({error:"Jumlah pesanan tidak sah."},422);
    if(paidTotal>0&&!/^\+?[0-9 ()-]{8,32}$/.test(phone))return reply({error:"Nombor telefon yang sah diperlukan untuk pembayaran."},400);
    if(!env.EBOOKS_BUCKET)return reply({error:"Storan e-buku peribadi belum tersedia."},503);
    const objects=await Promise.all(found.results.map(book=>env.EBOOKS_BUCKET.head(book.private_ebook_key)));
    if(objects.some(object=>!object))return reply({error:"Fail e-buku tidak ditemui dalam storan peribadi. Sila hubungi penerbit."},422);
    if(phone&&!customer.phone){
      await env.DB.prepare("UPDATE customers SET phone=? WHERE id=? AND (phone IS NULL OR phone='')").bind(phone,customer.id).run();
    }
    const now=new Date().toISOString();
    let freeOrderId=null;
    if(freeBooks.length){
      freeOrderId=crypto.randomUUID().replace(/-/g,"").slice(0,24);
      const freeItems=freeBooks.map(book=>env.DB.prepare("INSERT INTO commerce_order_items(id,order_id,book_id,title_snapshot,unit_price_minor) VALUES(?,?,?,?,0)").bind(crypto.randomUUID(),freeOrderId,book.id,book.title));
      const freeStatements=[
        env.DB.prepare("INSERT INTO commerce_orders(id,customer_id,customer_name,customer_email,customer_phone,subtotal_minor,status,payment_mode,paid_at,created_at,updated_at) VALUES(?,?,?,?,?,0,'paid',NULL,?,?,?)").bind(freeOrderId,customer.id,name,email,phone,now,now,now),
        ...freeItems,
        env.DB.prepare("INSERT OR IGNORE INTO commerce_entitlements(id,order_id,customer_email,book_id,customer_id) SELECT lower(hex(randomblob(16))),oi.order_id,o.customer_email,oi.book_id,o.customer_id FROM commerce_order_items oi JOIN commerce_orders o ON o.id=oi.order_id WHERE oi.order_id=? AND o.status='paid' AND o.customer_id IS NOT NULL").bind(freeOrderId)
      ];
      await env.DB.batch(freeStatements);
      try{await queuePaidOrderNotifications(freeOrderId,env);}catch(error){console.error("ILMU365 free-order email notification enqueue failed",freeOrderId,error?.message||"unknown");}
    }
    if(!paidBooks.length){
      return reply({success:true,free:true,free_books_granted:freeBooks.length,free_order_id:freeOrderId,amount_minor:0,currency:"MYR",message:"Pesanan percuma berjaya. Buku anda kini tersedia dalam My Library."});
    }
    const orderId=crypto.randomUUID().replace(/-/g,"").slice(0,24);
    const commissionRow=await env.DB.prepare("SELECT setting_value FROM system_settings WHERE setting_key='platform_commission_bps'").first();
    const platformRateBps=Number.isInteger(Number(commissionRow?.setting_value))&&Number(commissionRow.setting_value)>=0&&Number(commissionRow.setting_value)<=10000?Number(commissionRow.setting_value):3000;
    const publisherEmails=[...new Set(paidBooks.map(book=>String(book.publisher_email||"").trim().toLowerCase()).filter(Boolean))];
    if(publisherEmails.length){
      const marks=publisherEmails.map(()=>"?").join(",");
      const active=await env.DB.prepare("SELECT lower(email) AS email FROM admin_users WHERE role='publisher' AND is_active=1 AND lower(email) IN ("+marks+")").bind(...publisherEmails).all();
      const activeSet=new Set((active.results||[]).map(row=>row.email));
      if(publisherEmails.some(email=>!activeSet.has(email)))return reply({error:"Buku mempunyai Publisher yang tidak aktif atau tidak sah. Sila semak pemilik buku sebelum checkout."},409);
    }
    const itemStatements=paidBooks.map(book=>{
      const publisherEmail=String(book.publisher_email||"").trim().toLowerCase()||null;
      const lineTotal=Number(book.price_minor);
      const publisherShare=publisherEmail?Math.round(lineTotal*(10000-platformRateBps)/10000):0;
      const platformShare=lineTotal-publisherShare;
      return env.DB.prepare("INSERT INTO commerce_order_items(id,order_id,book_id,title_snapshot,unit_price_minor,publisher_email,platform_rate_bps,publisher_share_minor,platform_share_minor) VALUES(?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),orderId,book.id,book.title,book.price_minor,publisherEmail,platformRateBps,publisherShare,platformShare);
    });
    const activeConfig=await activePaymentConfig(env);
    const paymentMode=activeConfig.mode;
    if(!["sandbox","production"].includes(paymentMode)||!activeConfig.secretKey||!activeConfig.categoryCode){
      const message="Buku percuma telah dimasukkan ke My Library. Pembayaran buku berbayar belum dapat dimulakan kerana konfigurasi ToyyibPay belum tersedia.";
      if(freeBooks.length)return reply({success:true,partial:true,free_books_granted:freeBooks.length,free_order_id:freeOrderId,message});
      return reply({error:"Gateway ToyyibPay belum dikonfigurasi. Checkout dinyahaktifkan."},503);
    }
    await env.DB.prepare("INSERT INTO commerce_orders(id,customer_id,customer_name,customer_email,customer_phone,subtotal_minor,status,payment_mode,created_at,updated_at) VALUES(?,?,?,?,?,?,'pending',?,?,?)").bind(orderId,customer.id,name,email,phone,paidTotal,paymentMode,now,now).run();
    for(const statement of itemStatements)await statement.run();
    try{
      const base=activeConfig.base;
      const result=await toyPost("createBill",{userSecretKey:activeConfig.secretKey,categoryCode:activeConfig.categoryCode,billName:clean(paidBooks.length===1?paidBooks[0].title:"Pembelian "+paidBooks.length+" e-buku ILMU365",30),billDescription:clean("Pembelian: "+paidBooks.map(book=>book.title).join(", "),100),billPriceSetting:"1",billPayorInfo:"1",billAmount:String(paidTotal),billReturnUrl:"https://ilmu365.hellogomogie.com/payment-return.html?order_id="+orderId,billCallbackUrl:url.origin+"/api/payments/callback",billExternalReferenceNo:orderId,billTo:name,billEmail:email,billPhone:phone,billContentEmail:"0",billChargeToCustomer:"0",billExpiryDays:"3"},env,activeConfig);
      if(!Array.isArray(result)||!result[0]?.BillCode){
        const providerMessage=Array.isArray(result)?result[0]?.msg:result?.msg??result?.result??result;
        const diagnostic=typeof providerMessage==="string"?providerMessage:"INVALID_CREATE_BILL_RESPONSE";
        throw new Error("TOYYIBPAY_CREATE_BILL_REJECTED: "+clean(diagnostic,180));
      }
      const billCode=String(result[0].BillCode);
      await env.DB.prepare("UPDATE commerce_orders SET bill_code=?,updated_at=? WHERE id=? AND status='pending'").bind(billCode,new Date().toISOString(),orderId).run();
      return reply({success:true,order_id:orderId,bill_code:billCode,payment_url:base+"/"+encodeURIComponent(billCode),amount_minor:paidTotal,currency:"MYR",free_books_granted:freeBooks.length,free_order_id:freeOrderId,free_books_message:freeBooks.length?"Buku percuma telah dimasukkan ke My Library dan tidak bergantung pada pembayaran buku berbayar.":null});
    }catch(error){
      await env.DB.prepare("UPDATE commerce_orders SET status='failed',updated_at=? WHERE id=? AND status='pending'").bind(new Date().toISOString(),orderId).run();
      console.error("ILMU365 ToyyibPay create bill failed",{diagnostic:clean(error?.message??"UNKNOWN",220)});
      if(freeBooks.length)return reply({success:true,partial:true,free_books_granted:freeBooks.length,free_order_id:freeOrderId,message:"Buku percuma telah dimasukkan ke My Library. Bil buku berbayar tidak dapat dijana; anda boleh cuba semula untuk buku berbayar."});
      return reply({error:"Bil pembayaran tidak dapat dijana. Sila cuba lagi."},502);
    }
  }
  if(path==="/api/payments/verify"&&request.method==="POST"){
    const body=await request.json();
    const orderId=clean(body.order_id,40);
    if(!/^[a-f0-9]{24}$/i.test(orderId))return reply({error:"Rujukan pesanan tidak sah."},400);
    try{
      const order=await env.DB.prepare("SELECT bill_code FROM commerce_orders WHERE id=?").bind(orderId).first();
      if(!order)return reply({error:"Pesanan tidak ditemui."},404);
      if(!order.bill_code)return reply({error:"Bil pembayaran belum dijana untuk pesanan ini."},409);
      return reply(await settle(orderId,order.bill_code,env));
    }catch(error){
      console.error("ILMU365 payment verification failed",error);
      return reply({paid:false,error:"Pengesahan transaksi belum berjaya. Cuba semula sebentar lagi."},502);
    }
  }
  if(path==="/api/payments/callback"&&request.method==="POST"){
    const form=await request.formData();
    const orderId=clean(form.get("order_id"),40),billCode=clean(form.get("billcode"),80);
    if(!orderId||!billCode)return reply({error:"Callback tidak lengkap."},400);
    try{
      const result=await settle(orderId,billCode,env);
      return reply({success:true,paid:result.paid===true});
    }catch(error){
      console.error("ILMU365 payment callback verification failed",error);
      return reply({success:false},502);
    }
  }
  return null;
}
