import test from "node:test";
import assert from "node:assert/strict";
import { reconcilePaymentOrder } from "../src/payments.js";

function setup({ orderStatus = "paid", paymentReference = "invoice-1", transaction = [], subtotalMinor = 1990 } = {}) {
  const calls = [];
  const DB = { prepare(sql) { return { args: [], bind(...args) { this.args=args; return this; }, async first() { calls.push({sql,args:this.args}); return { id:"0123456789abcdef01234567", bill_code:"bill-1", status:orderStatus, subtotal_minor:subtotalMinor, payment_reference:paymentReference, payment_mode:"sandbox" }; } }; } };
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async (url,init)=>{ calls.push({url:String(url),body:init.body}); return Response.json(transaction); };
  return { DB, calls, restore(){globalThis.fetch=originalFetch;} };
}

test("reconciliation reports a matching paid gateway transaction without changing the order", async()=>{
 const h=setup({transaction:[{billpaymentStatus:"1",billpaymentAmount:"19.90",billpaymentInvoiceNo:"invoice-1"}]});
 try {
  const response=await reconcilePaymentOrder("0123456789abcdef01234567",{DB:h.DB,TOYYIBPAY_SANDBOX_SECRET_KEY:"secret",TOYYIBPAY_SANDBOX_CATEGORY_CODE:"cat",TOYYIBPAY_MODE:"production"});
  const data=await response.json();
  assert.equal(data.reconciliation,"matched");
  assert.equal(data.gateway_paid,true);
  assert.equal(data.expected_amount_minor,1990);
  assert.equal(h.calls.filter(x=>x.sql).length,1);
  assert.ok(!h.calls.some(x=>x.sql&&/^(INSERT|UPDATE|DELETE|REPLACE)\\b/i.test(x.sql.trim())));
  assert.match(h.calls.find(x=>x.url).url,/dev.toyyibpay.com/);
 } finally {h.restore();}
});

test("reconciliation matches customer-paid FPX fee against the net bill amount", async () => {
 const h=setup({orderStatus:"pending",paymentReference:null,subtotalMinor:990,transaction:[{billpaymentStatus:"1",billpaymentAmount:"10.90",transactionCharge:"1.00",chargeOn:"Amount",billExternalReferenceNo:"0123456789abcdef01234567",billpaymentInvoiceNo:"TP2612104077875984"}]});
 try {
  const response=await reconcilePaymentOrder("0123456789abcdef01234567",{DB:h.DB,TOYYIBPAY_SANDBOX_SECRET_KEY:"secret",TOYYIBPAY_SANDBOX_CATEGORY_CODE:"cat",TOYYIBPAY_MODE:"sandbox"});
  const data=await response.json();
  assert.equal(data.reconciliation,"gateway_paid_database_unsettled");
  assert.equal(data.gateway_paid,true);
  assert.equal(data.transactions[0].amount_minor,1090);
  assert.equal(data.transactions[0].transaction_fee_minor,100);
 } finally {h.restore();}
});

test("reconciliation flags successful gateway payment while database remains pending",async()=>{
 const h=setup({orderStatus:"pending",paymentReference:null,transaction:[{billpaymentStatus:"1",billpaymentAmount:"19.90"}]});
 try {
  const response=await reconcilePaymentOrder("0123456789abcdef01234567",{DB:h.DB,TOYYIBPAY_SANDBOX_SECRET_KEY:"secret",TOYYIBPAY_SANDBOX_CATEGORY_CODE:"cat",TOYYIBPAY_MODE:"sandbox"});
  assert.equal((await response.json()).reconciliation,"gateway_paid_database_unsettled");
 } finally {h.restore();}
});

test("reconciliation flags a paid database order without successful gateway evidence",async()=>{
 const h=setup({transaction:[]});
 try {
  const response=await reconcilePaymentOrder("0123456789abcdef01234567",{DB:h.DB,TOYYIBPAY_SANDBOX_SECRET_KEY:"secret",TOYYIBPAY_SANDBOX_CATEGORY_CODE:"cat",TOYYIBPAY_MODE:"production"});
  assert.equal((await response.json()).reconciliation,"database_paid_gateway_unconfirmed");
 } finally {h.restore();}
});

test("reconciliation flags mismatched payment references",async()=>{
 const h=setup({transaction:[{billpaymentStatus:"1",billpaymentAmount:"19.90",billpaymentInvoiceNo:"different-invoice"}]});
 try {
  const response=await reconcilePaymentOrder("0123456789abcdef01234567",{DB:h.DB,TOYYIBPAY_SANDBOX_SECRET_KEY:"secret",TOYYIBPAY_SANDBOX_CATEGORY_CODE:"cat",TOYYIBPAY_MODE:"production"});
  assert.equal((await response.json()).reconciliation,"reference_mismatch");
 } finally {h.restore();}
});

test("reconciliation rejects orders without a bill code and does not call gateway",async()=>{
 const h=setup();
 const db={
  prepare(sql){
   return {
    bind(){return this;},
    async first(){return {id:"x",bill_code:null,status:"pending",subtotal_minor:1990};}
   };
  }
 };
 try {
  const response=await reconcilePaymentOrder("x",{DB:db,TOYYIBPAY_SANDBOX_SECRET_KEY:"secret",TOYYIBPAY_SANDBOX_CATEGORY_CODE:"cat"});
  assert.equal(response.status,409);
  assert.equal(h.calls.filter(x=>x.url).length,0);
 } finally {h.restore();}
});
