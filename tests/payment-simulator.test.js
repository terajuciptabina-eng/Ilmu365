import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createPaymentSimulator} from "./test-payment-simulator.js";

test("simulated checkout creates a local-only pending bill",()=>{
 const s=createPaymentSimulator(),b=s.createBill({orderId:"o1",customerId:"c1",bookIds:["b1"],amountMinor:2500});
 assert.equal(b.simulated,true); assert.match(b.payment_url,/^http:\/\/localhost\//);
 assert.equal(s.getOrder("o1").status,"pending"); assert.equal(s.hasEntitlement("c1","b1"),false);
});
test("success settles once and grants only the purchasing customer's books",()=>{
 const s=createPaymentSimulator(),b=s.createBill({orderId:"o2",customerId:"c2",bookIds:["b2","b3"],amountMinor:4990});
 s.setBillStatus(b.bill_code,"success");
 assert.equal(s.settle("o2",b.bill_code).paid,true);
 assert.equal(s.settle("o2",b.bill_code).already_paid,true);
 assert.equal(s.hasEntitlement("c2","b2"),true); assert.equal(s.hasEntitlement("other","b2"),false);
});
test("pending, failed and cancelled bills never grant entitlements",()=>{
 for(const status of ["pending","failed","cancelled"]){const s=createPaymentSimulator(),b=s.createBill({orderId:"o-"+status,customerId:"c",bookIds:["b"],amountMinor:1000});s.setBillStatus(b.bill_code,status);assert.equal(s.settle(b.order_id,b.bill_code).paid,false);assert.equal(s.hasEntitlement("c","b"),false);}
});
test("amount mismatch and cross-order bill matching are rejected",()=>{
 const s=createPaymentSimulator(),a=s.createBill({orderId:"a",customerId:"ca",bookIds:["ba"],amountMinor:1200}),b=s.createBill({orderId:"b",customerId:"cb",bookIds:["bb"],amountMinor:2400});
 s.setBillStatus(a.bill_code,"success",1199); assert.equal(s.settle("a",a.bill_code).paid,false);
 assert.equal(s.settle("b",a.bill_code).paid,false); assert.equal(s.hasEntitlement("ca","ba"),false);
 assert.deepEqual(s.counts,{orders:2,bills:2,entitlements:0});
});
test("test simulator is not imported into production Worker or payment runtime",async()=>{
 const w=await readFile(new URL("../src/worker.js",import.meta.url),"utf8"),p=await readFile(new URL("../src/payments.js",import.meta.url),"utf8");
 assert.doesNotMatch(w,/test-payment-simulator/); assert.doesNotMatch(p,/test-payment-simulator/);
});
