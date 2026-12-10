import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

test("production payment runtime has no mock settlement endpoint or separate staging checkout page",async()=>{
 const payments=await readFile(new URL("../src/payments.js",import.meta.url),"utf8");
 const worker=await readFile(new URL("../src/worker.js",import.meta.url),"utf8");
 assert.doesNotMatch(payments,/\/api\/payments\/test\/settle|SIM-SUCCESS-|SIM-FAILED-|__staging/);
 assert.doesNotMatch(worker,/stagingTestHtml|__staging/);
 assert.match(payments,/payment_mode/);
 assert.match(payments,/order\.payment_mode/);
});
