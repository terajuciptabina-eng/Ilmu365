import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

test("staging Worker uses separate D1 and private R2 resources with no production routes",async()=>{
 const config=JSON.parse(await readFile(new URL("../wrangler.staging.jsonc",import.meta.url),"utf8"));
 assert.equal(config.name,"ilmu365-api-staging");
 assert.equal(config.workers_dev,true);
 assert.deepEqual(config.routes,undefined);
 assert.equal(config.d1_databases[0].database_name,"ilmu365-staging-db");
 assert.equal(config.d1_databases[0].database_id,"REPLACE_WITH_STAGING_D1_DATABASE_ID");
 assert.equal(config.r2_buckets[0].bucket_name,"ilmu365-staging-private-books");
 assert.equal(config.vars.ILMU365_ENVIRONMENT,"staging");
 assert.doesNotMatch(config.vars.ALLOWED_ORIGINS,/ilmu365\.hellogomogie\.com/);
});

test("staging provisioning and deploy workflow is manual and uses staging-only auth secrets",async()=>{
 const workflow=await readFile(new URL("../.github/workflows/staging-api.yml",import.meta.url),"utf8");
 assert.match(workflow,/workflow_dispatch:/);
 assert.match(workflow,/workflow_dispatch:/);
 assert.match(workflow,/branches:\s*\[main\]/);
 assert.match(workflow,/ilmu365-staging-db/);
 assert.match(workflow,/ILMU365_STAGING_JWT_SECRET/);
 assert.match(workflow,/ILMU365_STAGING_ADMIN_BOOTSTRAP_SECRET/);
 assert.match(workflow,/wrangler\.staging\.jsonc/);
 assert.match(workflow,/ilmu365-staging-db/);
 assert.doesNotMatch(workflow,/TOYYIBPAY_SECRET_KEY/);
});

test("staging bootstrap provisions only staging-named resources",async()=>{
 const script=await readFile(new URL("../scripts/bootstrap-staging.mjs",import.meta.url),"utf8");
 assert.match(script,/ilmu365-staging-db/);
 assert.match(script,/ilmu365-staging-private-books/);
 assert.doesNotMatch(script,/ilmu365-db["']/);
 assert.doesNotMatch(script,/ilmu365-private-books["']/);
});
