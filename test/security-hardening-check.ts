/**
 * Regression checks for the security-hardening pass (SECURITY_AUDIT.md):
 *   - POST /api/auth/logout revokes every outstanding session token
 *   - password change invalidates previously issued tokens
 *   - Legacy Key rotation revokes previously issued guest (Family View) tokens
 *   - CORS allowlist: unknown origins get no Access-Control-Allow-Origin
 *   - /api/upload rejects bytes that don't match the declared extension
 *   - AI cost limiter returns 429 for /api/describe-image past the per-minute cap
 *   - /api/subscription/webhook: bad signature 400, replayed order idempotent
 *   - vault AES-256-GCM envelope: round-trip, tamper rejection, plaintext passthrough
 *   - profile email change cannot collide with another account's address
 */
import assert from "assert";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import os from "os";

// Isolate the db file BEFORE importing server.ts (it reads env at module load).
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lifebook-sec-"));
process.chdir(tmpDir); // same isolation as server-routes-check (no real .env)
process.env.LIFEBOOK_DB_PATH = path.join(tmpDir, "db.json");
process.env.LIFEBOOK_SKIP_AUTOSTART = "1";
process.env.SESSION_SECRET = "test-secret-for-security-check";
// Vault encryption on for this process — exercises seal/open in the server module.
process.env.VAULT_ENC_KEYS = "test-vault-key-1";
// Razorpay "configured" so the webhook route runs its signature checks.
process.env.RAZORPAY_KEY_ID = "rzp_test_dummy";
process.env.RAZORPAY_KEY_SECRET = "dummy_secret_for_signature_tests";
process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test_dummy";

const serverModule = await import("../server");
const app: any = (serverModule as any).default;
const resetAuthRateLimiter: () => void = (serverModule as any).resetAuthRateLimiterForTests;
const resetAiRateLimiter: () => void = (serverModule as any).resetAiRateLimiterForTests;
const sealVaultValue: (v: any) => string = (serverModule as any).sealVaultValue;
const openVaultValue: (v: any) => any = (serverModule as any).openVaultValue;
const vaultEncryptionEnabled: () => boolean = (serverModule as any).vaultEncryptionEnabled;

const server = app.listen(0);
const base = `http://127.0.0.1:${(server.address() as any).port}`;

async function call(method: string, url: string, body?: any, token?: string, headers: Record<string, string> = {}, rawBody?: string) {
  const res = await fetch(base + url, {
    method,
    headers: {
      ...(rawBody !== undefined || headers["Content-Type"] ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: rawBody !== undefined ? rawBody : body === undefined ? undefined : JSON.stringify(body),
  });
  let json: any = null;
  try { json = await res.json(); } catch { /* non-JSON */ }
  return { status: res.status, body: json, headers: res.headers };
}

async function registerUser(name: string, email: string): Promise<string> {
  resetAuthRateLimiter();
  const reg = await call("POST", "/api/auth/register", {
    name, email, password: "Sup3rSecret!", dob: "1990-01-01",
  });
  assert.strictEqual(reg.status, 201, `register failed: ${JSON.stringify(reg.body)}`);
  const login = await call("POST", "/api/auth/login", { email, password: "Sup3rSecret!" });
  assert.strictEqual(login.status, 200, `login failed: ${JSON.stringify(login.body)}`);
  return login.body.id;
}

let passed = 0;
function check(name: string, fn: () => Promise<void>) {
  return fn().then(() => {
    passed++;
    console.log(`PASS: ${name}`);
  });
}

// The token timestamp has 1ms resolution; wait a tick so a revocation stamp
// can't land in the same millisecond as the token it must outlive.
const tick = () => new Promise((r) => setTimeout(r, 5));

await check("logout revokes outstanding session tokens", async () => {
  const token = await registerUser("Logout User", "logout@example.com");
  const okBefore = await call("GET", "/api/memories", undefined, token);
  assert.strictEqual(okBefore.status, 200);
  await tick();
  const out = await call("POST", "/api/auth/logout", undefined, token);
  assert.strictEqual(out.status, 200, JSON.stringify(out.body));
  const after = await call("GET", "/api/memories", undefined, token);
  assert.strictEqual(after.status, 401, "token must be dead after logout");
  // A fresh login works and issues a live token
  resetAuthRateLimiter();
  const login = await call("POST", "/api/auth/login", { email: "logout@example.com", password: "Sup3rSecret!" });
  assert.strictEqual(login.status, 200);
  const okAfter = await call("GET", "/api/memories", undefined, login.body.id);
  assert.strictEqual(okAfter.status, 200, "new login session must work after re-auth");
});

await check("password change invalidates previously issued tokens", async () => {
  resetAuthRateLimiter();
  const reg = await call("POST", "/api/auth/register", {
    name: "Pw Change", email: "pwchange@example.com", password: "Sup3rSecret!", dob: "1990-01-01",
  });
  assert.strictEqual(reg.status, 201);
  const oldToken = reg.body.id;
  await tick();
  const chg = await call("PUT", "/api/settings/password", {
    currentPassword: "Sup3rSecret!", newPassword: "N3wSecret123",
  }, oldToken);
  assert.strictEqual(chg.status, 200, JSON.stringify(chg.body));
  const dead = await call("GET", "/api/memories", undefined, oldToken);
  assert.strictEqual(dead.status, 401, "token issued before the password change must be revoked");
  resetAuthRateLimiter();
  const login = await call("POST", "/api/auth/login", { email: "pwchange@example.com", password: "N3wSecret123" });
  assert.strictEqual(login.status, 200, "new password must work");
  const alive = await call("GET", "/api/memories", undefined, login.body.id);
  assert.strictEqual(alive.status, 200);
});

await check("Legacy Key rotation revokes previously issued guest tokens", async () => {
  const ownerToken = await registerUser("Rotation Owner", "rotowner@example.com");
  const me = await call("GET", "/api/auth/current-user", undefined, ownerToken);
  const legacyKey = me.body.legacyKey;
  assert.ok(legacyKey);
  resetAuthRateLimiter();
  const guestLogin = await call("POST", "/api/auth/family-login", { legacyKey, familyMemberName: "Cousin" });
  assert.strictEqual(guestLogin.status, 200, JSON.stringify(guestLogin.body));
  const guestToken: string = guestLogin.body.id;
  const okBefore = await call("GET", "/api/memories", undefined, guestToken);
  assert.strictEqual(okBefore.status, 200, "guest read must work before rotation");
  await tick();
  const rot = await call("POST", "/api/settings/legacy-key/regenerate", undefined, ownerToken);
  assert.strictEqual(rot.status, 200);
  assert.notStrictEqual(rot.body.legacyKey, legacyKey);
  const dead = await call("GET", "/api/memories", undefined, guestToken);
  assert.strictEqual(dead.status, 401, "old guest token must die when the key rotates");
  // A new login with the rotated key issues a working guest token
  resetAuthRateLimiter();
  const relogin = await call("POST", "/api/auth/family-login", { legacyKey: rot.body.legacyKey, familyMemberName: "Cousin" });
  assert.strictEqual(relogin.status, 200);
  const alive = await call("GET", "/api/memories", undefined, relogin.body.id);
  assert.strictEqual(alive.status, 200);
});

await check("Legacy Key encodes the owner's DOB and can be customised", async () => {
  const token = await registerUser("Key Owner", "keyowner@example.com");
  const me = await call("GET", "/api/auth/current-user", undefined, token);
  assert.match(me.body.legacyKey, /^LB-01011990-[A-Z]{6}$/, "generated key must encode the DOB");

  const custom = await call("POST", "/api/settings/legacy-key/custom", { legacyKey: "lb-my-own-key" }, token);
  assert.strictEqual(custom.status, 200, JSON.stringify(custom.body));
  assert.strictEqual(custom.body.legacyKey, "LB-MY-OWN-KEY");
  resetAuthRateLimiter();
  const guest = await call("POST", "/api/auth/family-login", { legacyKey: "LB-MY-OWN-KEY", familyMemberName: "Friend" });
  assert.strictEqual(guest.status, 200, JSON.stringify(guest.body));

  const bad = await call("POST", "/api/settings/legacy-key/custom", { legacyKey: "nope" }, token);
  assert.strictEqual(bad.status, 400, "malformed custom key must be rejected");
});

await check("CORS: unknown origins get no Allow-Origin; allowlisted dev origin does", async () => {
  const evil = await call("GET", "/api/health", undefined, undefined, { Origin: "https://evil.example" });
  assert.strictEqual(evil.status, 200);
  assert.strictEqual(evil.headers.get("access-control-allow-origin"), null, "evil origin must not be granted");
  const allowed = await call("GET", "/api/health", undefined, undefined, { Origin: "http://localhost:3000" });
  assert.strictEqual(allowed.headers.get("access-control-allow-origin"), "http://localhost:3000", "allowlisted origin must be echoed");
});

await check("upload rejects bytes that don't match the declared extension", async () => {
  const token = await registerUser("Magic Uploader", "magic@example.com");
  const notPng = await call("POST", "/api/upload", {
    filename: "fake.png", type: "image",
    base64Data: Buffer.from("<script>alert(1)</script>not a png").toString("base64"),
  }, token);
  assert.strictEqual(notPng.status, 415, `polyglot upload must be rejected, got ${notPng.status}`);
  const realPng = await call("POST", "/api/upload", {
    filename: "pixel.png", type: "image",
    base64Data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  }, token);
  assert.strictEqual(realPng.status, 200, `real PNG must still upload: ${JSON.stringify(realPng.body)}`);
});

await check("AI cost limiter 429s describe-image past the per-minute cap", async () => {
  const token = await registerUser("AI Burner", "aiburner@example.com");
  resetAiRateLimiter();
  // Calls 1-10 pass the limiter and 400 on missing image data
  for (let i = 0; i < 10; i++) {
    const res = await call("POST", "/api/describe-image", {}, token);
    assert.strictEqual(res.status, 400, `call ${i + 1} should pass the limiter (400 on missing data), got ${res.status}`);
  }
  const limited = await call("POST", "/api/describe-image", {}, token);
  assert.strictEqual(limited.status, 429, "11th AI call must be rate limited with 429");
});

await check("webhook rejects bad signatures and replays are idempotent", async () => {
  const payload = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { order_id: "order_replay_1", payment_id: "pay_1", amount: 4900 } } },
  });

  // No signature
  const noSig = await call("POST", "/api/subscription/webhook", undefined, undefined,
    { "Content-Type": "application/json" }, payload);
  assert.strictEqual(noSig.status, 400);

  // Wrong signature
  const badSig = await call("POST", "/api/subscription/webhook", undefined, undefined,
    { "Content-Type": "application/json", "X-Razorpay-Signature": "deadbeef" }, payload);
  assert.strictEqual(badSig.status, 400);

  // Unknown event type is acknowledged (no grant attempted)
  const eventBody = JSON.stringify({ event: "payment.failed", payload: {} });
  const goodEventSig = crypto.createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET!).update(eventBody).digest("hex");
  const ignored = await call("POST", "/api/subscription/webhook", undefined, undefined,
    { "Content-Type": "application/json", "X-Razorpay-Signature": goodEventSig }, eventBody);
  assert.strictEqual(ignored.status, 200);
  assert.strictEqual(ignored.body.ignored, true);

  // Valid signature + order already recorded -> replayed no-op (no network call)
  const dbPath = process.env.LIFEBOOK_DB_PATH as string;
  const db = JSON.parse(fs.readFileSync(dbPath, "utf-8"));
  db.payments = [{ orderId: "order_replay_1", paymentId: "pay_0", userId: "nobody", planName: "Basic Plan" }];
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
  const sig = crypto.createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET!).update(payload).digest("hex");
  const replay = await call("POST", "/api/subscription/webhook", undefined, undefined,
    { "Content-Type": "application/json", "X-Razorpay-Signature": sig }, payload);
  assert.strictEqual(replay.status, 200, JSON.stringify(replay.body));
  assert.strictEqual(replay.body.replayed, true, "replayed webhook must not double-grant");
});

await check("vault encryption: round-trip, tamper rejection, plaintext passthrough", async () => {
  assert.strictEqual(vaultEncryptionEnabled(), true, "VAULT_ENC_KEYS was set for this process");
  const original = { users: [{ id: "u1", secret: "family memories" }] };
  const sealed = sealVaultValue(original);
  assert.ok(sealed.startsWith("enc:v1:"), "sealed value must carry the versioned envelope");
  assert.ok(!sealed.includes("family memories"), "ciphertext must not contain plaintext");
  assert.deepStrictEqual(openVaultValue(sealed), original, "round-trip must return the exact value");

  // Tamper with the ciphertext — GCM auth must reject, not decode
  const parts = sealed.split(":"); // ["enc", "v1", iv, tag, ct...]
  const ct = Buffer.from(parts.slice(4).join(":"), "base64");
  ct[0] ^= 0xff;
  const tampered = [parts[0], parts[1], parts[2], parts[3], ct.toString("base64")].join(":");
  assert.throws(() => openVaultValue(tampered), /failed authentication|malformed/, "tampered ciphertext must be rejected");

  // Pre-encryption rows (plain objects) pass through unchanged
  assert.deepStrictEqual(openVaultValue(original), original, "plaintext rows must stay readable");
});

await check("profile email change cannot collide with another account", async () => {
  await registerUser("Email Target", "target@example.com");
  const token = await registerUser("Email Squatter", "squatter@example.com");
  const res = await call("PUT", "/api/settings/profile", { email: "target@example.com" }, token);
  assert.strictEqual(res.status, 400, "duplicate email must be rejected");
  const bad = await call("PUT", "/api/settings/profile", { email: "not-an-email" }, token);
  assert.strictEqual(bad.status, 400, "malformed email must be rejected");
  const ok = await call("PUT", "/api/settings/profile", { email: "squatter2@example.com" }, token);
  assert.strictEqual(ok.status, 200, "own unique email change must work");
});

server.close();

console.log(`\nSECURITY HARDENING CHECK PASSED (${passed} checks)`);
