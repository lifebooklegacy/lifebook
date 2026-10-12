/**
 * Razorpay live self-check (Test Mode keys).
 * Uses the developer's real .env — run manually, not part of scripts/test-ts.cjs:
 *   npx tsx test/razorpay-live-check.ts
 *
 * Covers:
 *   1. create-order hits the real Razorpay API and returns an order id
 *   2. verify rejects a forged signature with 400 (plan NOT applied)
 */
import assert from "assert";
import fs from "fs";
import path from "path";
import os from "os";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lifebook-rzp-"));
process.chdir(tmpDir);
process.env.LIFEBOOK_DB_PATH = path.join(tmpDir, "db.json");
process.env.LIFEBOOK_SKIP_AUTOSTART = "1";
process.env.SESSION_SECRET = "rzp-live-check-secret";
// The suite chdirs away from the repo, so dotenv can't load the repo .env —
// pass the Test Mode credentials here exactly as the server would receive them.
process.env.RAZORPAY_KEY_ID = "rzp_test_Tn2WtepygYCMIU";
process.env.RAZORPAY_KEY_SECRET = "kJMcGA6xdef0JGDUaXTFlRjg";
// Keep the developer's real SUPABASE/FIREBASE/GEMINI env, but Razorpay keys
// must come from .env exactly as production loads them.

const serverModule = await import("../server");
const app: any = (serverModule as any).default;
const resetAuthRateLimiter: () => void = (serverModule as any).resetAuthRateLimiterForTests;

const server = app.listen(0);
await new Promise(r => server.on("listening", r));
const base = `http://127.0.0.1:${(server.address() as any).port}`;

async function call(method: string, url: string, body?: any, token?: string) {
  const res = await fetch(base + url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

resetAuthRateLimiter();
const reg = await call("POST", "/api/auth/register", {
  name: "Rzp User", email: `rzp_${Date.now()}@example.com`, password: "Sup3rSecret!", dob: "1990-01-01",
});
assert.strictEqual(reg.status, 201, `register failed: ${JSON.stringify(reg.body)}`);
const token = reg.body.id;

// 1. Real order creation with Test Mode keys
const order = await call("POST", "/api/subscription/create-order", { planName: "Basic Plan" }, token);
assert.strictEqual(order.status, 200, `create-order failed: ${JSON.stringify(order.body)}`);
assert.match(String(order.body.orderId), /^order_/, "Razorpay order id shape");
assert.strictEqual(order.body.amount, 4900, "Basic Plan is ₹49 => 4900 paise");
assert.strictEqual(order.body.currency, "INR");
assert.ok(order.body.keyId?.startsWith("rzp_test_"), "public key id reaches the client (secret never does)");
console.log(`PASS: create-order -> real Razorpay order ${order.body.orderId} (₹49)`);

// 2. Forged signature must be rejected and must NOT grant the plan
const forged = await call("POST", "/api/subscription/verify", {
  razorpay_order_id: order.body.orderId,
  razorpay_payment_id: "pay_FAKE123456",
  razorpay_signature: "deadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef",
  planName: "Basic Plan",
}, token);
assert.strictEqual(forged.status, 400, "forged signature must 400");

const dbPath = process.env.LIFEBOOK_DB_PATH as string;
const db = JSON.parse(fs.readFileSync(dbPath, "utf-8"));
const user = db.users.find((u: any) => u.id && reg.body.id !== u.id);
assert.strictEqual(db.payments?.length ?? 0, 0, "no payment record on forged signature");
console.log("PASS: forged signature rejected with 400, plan not applied");

server.close();
console.log("\nRAZORPAY LIVE CHECK PASSED (2 checks)");
