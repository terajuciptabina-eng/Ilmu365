import test from "node:test";
import assert from "node:assert/strict";
import { settleAdminPaymentOrder } from "../src/payments.js";

function harness(transaction, expectedBase="dev.toyyibpay.com") {
  const order = { id:"a1b2c3d4e5f60718293a4b5c", bill_code:"bill-123", status:"pending", customer_id:"customer-1", subtotal_minor:990, payment_mode:expectedBase==="toyyibpay.com"?"production":"sandbox" };
  const audit = [];
  let status = order.status;
  const DB = {
    prepare(sql) {
      return {
        args: [],
        bind(...args) { this.args=args; return this; },
        async first() {
          if (sql.includes("SELECT id, bill_code, status, customer_id")) return { ...order, status };
          if (sql.includes("SELECT * FROM commerce_orders")) return { ...order, status };
          if (sql.includes("SELECT status FROM commerce_orders")) return { status };
          return null;
        },
        async run() { audit.push({sql,args:this.args}); return { success:true }; }
      };
    },
    async batch(statements) { status="paid"; order.status="paid"; return statements.map(()=>({success:true})); }
  };
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async (url,init)=>{
    assert.match(String(url),new RegExp(expectedBase.replaceAll(".", "\\.")));
    const form=new URLSearchParams(init.body);
    assert.equal(form.get("billCode"),"bill-123");
    return Response.json(transaction);
  };
  return {order,DB,audit,restore(){globalThis.fetch=originalFetch;}};
}

test("Super Admin settlement verifies exact ToyyibPay payment, marks paid and audits",async()=>{
 const h=harness([{billpaymentStatus:"1",billpaymentAmount:"10.90",transactionCharge:"1.00",chargeOn:"Amount",billExternalReferenceNo:"a1b2c3d4e5f60718293a4b5c",billpaymentInvoiceNo:"TP-123"}]);
 try{
  const response=await settleAdminPaymentOrder(h.order.id,{DB:h.DB,TOYYIBPAY_SANDBOX_SECRET_KEY:"secret",TOYYIBPAY_SANDBOX_CATEGORY_CODE:"category"},"owner@example.com");
  assert.equal(response.status,200);
  assert.equal((await response.json()).paid,true);
  assert.equal(h.order.status,"paid");
  assert.equal(h.audit.length,1);
  assert.equal(h.audit[0].args[2],"payment.admin_settled");
 }finally{h.restore();}
});

test("Super Admin settlement refuses a gateway transaction that does not match",async()=>{
 const h=harness([{billpaymentStatus:"1",billpaymentAmount:"20.90",billExternalReferenceNo:"another-order"}]);
 try{
  const response=await settleAdminPaymentOrder(h.order.id,{DB:h.DB,TOYYIBPAY_SANDBOX_SECRET_KEY:"secret",TOYYIBPAY_SANDBOX_CATEGORY_CODE:"category"},"owner@example.com");
  assert.equal(response.status,409);
  assert.equal((await response.json()).paid,false);
  assert.equal(h.order.status,"pending");
  assert.equal(h.audit.length,0);
 }finally{h.restore();}
});

test("Super Admin settlement refuses orders without a customer account",async()=>{
 const h=harness([]);
 try{
  h.order.customer_id=null;
  const response=await settleAdminPaymentOrder(h.order.id,{DB:h.DB},"owner@example.com");
  assert.equal(response.status,409);
  assert.equal(h.order.status,"pending");
 }finally{h.restore();}
});

test("Production orders settle only through the Production ToyyibPay endpoint and credentials",async()=>{
 const h=harness([{billpaymentStatus:"1",billpaymentAmount:"9.90",billExternalReferenceNo:"a1b2c3d4e5f60718293a4b5c",billpaymentInvoiceNo:"LIVE-123"}],"toyyibpay.com");
 try{
  const response=await settleAdminPaymentOrder(h.order.id,{DB:h.DB,TOYYIBPAY_PRODUCTION_SECRET_KEY:"live-secret",TOYYIBPAY_PRODUCTION_CATEGORY_CODE:"live-category"},"owner@example.com");
  assert.equal(response.status,200);
  assert.equal((await response.json()).paid,true);
  assert.equal(h.order.status,"paid");
 }finally{h.restore();}
});
