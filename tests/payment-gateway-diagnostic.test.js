import test from "node:test";
import assert from "node:assert/strict";
import { checkToyyibPayGateway } from "../src/payments.js";

async function runDiagnostic(payload, categoryCode = "test-category-code") {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.match(String(url), /getCategoryDetails$/);
    const form = new URLSearchParams(init.body);
    assert.equal(form.get("userSecretKey"), "diagnostic-test-secret");
    assert.equal(form.get("categoryCode"), categoryCode);
    return Response.json(payload);
  };
  try {
    const response = await checkToyyibPayGateway({
      TOYYIBPAY_PRODUCTION_SECRET_KEY: "diagnostic-test-secret",
      TOYYIBPAY_PRODUCTION_CATEGORY_CODE: categoryCode,
      DB: { prepare() { return { async first() { return { setting_value: "production" }; } }; } }
    });
    return { status: response.status, body: await response.json() };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("ToyyibPay object with empty CategoryName and no status is classified as incomplete metadata", async () => {
  const result = await runDiagnostic({ CategoryName: "" });
  assert.equal(result.status, 502);
  assert.equal(result.body.category, "unverified");
  assert.equal(result.body.classification, "category_metadata_incomplete");
  assert.equal(result.body.category_name, "");
  assert.equal(result.body.category_status, "");
  assert.equal(result.body.response_shape, "object");
  assert.deepEqual(result.body.response_keys, ["CategoryName"]);
  assert.match(result.body.diagnostic, /category code, Secret Key dan persekitaran/);
  assert.doesNotMatch(JSON.stringify(result.body), /diagnostic-test-secret/);
});

test("ToyyibPay category name without status is not incorrectly treated as active", async () => {
  const result = await runDiagnostic({ CategoryName: "ILMU365" });
  assert.equal(result.status, 502);
  assert.equal(result.body.category, "unverified");
  assert.equal(result.body.classification, "category_status_unavailable");
  assert.equal(result.body.category_name, "ILMU365");
  assert.deepEqual(result.body.response_keys, ["CategoryName"]);
});

test("ToyyibPay documented categoryStatus 1 remains active", async () => {
  const result = await runDiagnostic([{ categoryName: "ILMU365", categoryStatus: "1" }]);
  assert.equal(result.status, 200);
  assert.equal(result.body.category, "active");
  assert.equal(result.body.classification, "category_active");
});

test("hyphenated segmented category code is flagged as a configuration hint without being rejected or exposed as a secret", async () => {
  const code = "6j92da0j-mz4c-o8zd-cm8k-bjg0aq1g";
  const result = await runDiagnostic({ CategoryName: "" }, code);
  assert.equal(result.status, 502);
  assert.equal(result.body.category_code_length, 32);
  assert.equal(result.body.category_code_looks_segmented, true);
  assert.match(result.body.category_code_hint, /Category Code dalam portal ToyyibPay/);
  assert.equal(result.body.category_code, code);
  assert.doesNotMatch(JSON.stringify(result.body), /diagnostic-test-secret/);
});
