import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

test("mock payment endpoints are guarded by staging environment and explicit mock flag",async()=>{
 const payments=await readFile(new URL("../src/payments.js",import.meta.url),"utf8");
 assert.match(payments,/env\.ILMU365_ENVIRONMENT==="staging"&&env\.STAGING_PAYMENT_MODE==="mock"/);
 assert.match(payments,/\/api\/payments\/test\/settle/);
 assert.match(payments,/customer_id=\?/);
 assert.match(payments,/SIM-SUCCESS-/);
 assert.match(payments,/SIM-FAILED-/);
});

test("staging harness is served only by staging Worker",async()=>{
 const worker=await readFile(new URL("../src/worker.js",import.meta.url),"utf8");
 assert.match(worker,/env\.ILMU365_ENVIRONMENT === "staging" && path === "\/__staging"/);
 assert.match(worker,/stagingTestHtml/);
});

test("staging deployment seeds a private test PDF and mock mode without Production resources",async()=>{
 const config=JSON.parse(await readFile(new URL("../wrangler.staging.jsonc",import.meta.url),"utf8"));
 assert.equal(config.name,"ilmu365-api-staging");
 assert.equal(config.vars.ILMU365_ENVIRONMENT,"staging");
 assert.equal(config.vars.STAGING_PAYMENT_MODE,"mock");
 assert.equal(config.d1_databases[0].database_name,"ilmu365-staging-db");
 assert.equal(config.r2_buckets[0].bucket_name,"ilmu365-staging-private-books");
 const workflow=await readFile(new URL("../.github/workflows/staging-api.yml",import.meta.url),"utf8");
 assert.match(workflow,/node scripts\/seed-staging\.mjs/);
 assert.match(workflow,/wrangler\.staging\.jsonc/);
 assert.doesNotMatch(workflow,/TOYYIBPAY_SECRET_KEY/);
});

test("staging test page uses real customer auth, checkout, library and private PDF endpoints",async()=>{
 const page=await readFile(new URL("../src/staging.js",import.meta.url),"utf8");
 for(const route of ["/api/customer/auth/"+kind,"/api/payments/create","/api/payments/test/settle","/api/customer/library","/api/customer/books/"]) assert.ok(page.includes(route),route);
 assert.match(page,/const body=\{email:/);
 assert.match(page,/kind==="register"/);
 assert.match(page,/STAGING ONLY/);
 assert.match(page,/NO REAL CHARGE/);
});
