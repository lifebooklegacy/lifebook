/**
 * Regression check for Google Sign-In server verification.
 *
 * The deployed bug: /api/auth/providers reported googleEnabled=false unless a
 * full service-account key (FIREBASE_PRIVATE_KEY) existed, so real Google
 * sign-in was refused even though Firestore-free ID token verification only
 * needs the project ID.
 *
 * This check boots the server with ONLY FIREBASE_PROJECT_ID set and asserts:
 *   - googleEnabled is true (ID token verification is possible)
 *   - demoGoogleEnabled stays false (no silent insecure fallback)
 *   - a non-JWT credential is still rejected with 501 (fail-closed)
 *   - a JWT-shaped credential reaches verification and is rejected with 401
 */
import assert from "assert";
import fs from "fs";
import path from "path";
import os from "os";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lifebook-google-test-"));
// Isolate from the developer's .env (real creds) the same way the other checks do.
process.chdir(tmpDir);
process.env.LIFEBOOK_DB_PATH = path.join(tmpDir, "db.json");
process.env.LIFEBOOK_SKIP_AUTOSTART = "1";
process.env.SESSION_SECRET = "test-secret-for-google-check";

// Project ID only: no service account, no demo switch.
process.env.FIREBASE_PROJECT_ID = "lifebook-test-project";
delete process.env.FIREBASE_CLIENT_EMAIL;
delete process.env.FIREBASE_PRIVATE_KEY;
delete process.env.DEMO_INSECURE_GOOGLE;

const serverModule = await import("../server");
const app: any = (serverModule as any).default;
const resetAuthRateLimiter: () => void = (serverModule as any).resetAuthRateLimiterForTests;

const server = app.listen(0);
const base = `http://127.0.0.1:${(server.address() as any).port}`;

async function call(method: string, url: string, body?: any) {
  const res = await fetch(base + url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

let failed = false;
async function check(name: string, fn: () => Promise<void>) {
  try {
    resetAuthRateLimiter?.();
    await fn();
    console.log(`ok   - ${name}`);
  } catch (err: any) {
    failed = true;
    console.error(`FAIL - ${name}\n       ${err?.message || err}`);
  }
}

await check("project ID alone advertises Google Sign-In", async () => {
  const providers = await call("GET", "/api/auth/providers");
  assert.strictEqual(providers.status, 200);
  assert.strictEqual(providers.body.googleEnabled, true, "project ID must be enough to verify ID tokens");
  assert.strictEqual(providers.body.demoGoogleEnabled, false, "demo picker must stay off unless asked for");
});

await check("demo-shaped credential is still refused when demo mode is off", async () => {
  const res = await call("POST", "/api/auth/google", { credential: "oauth@example.com|OAuth User" });
  assert.strictEqual(res.status, 501, JSON.stringify(res.body));
});

await check("JWT-shaped credential goes to verification and is rejected", async () => {
  const res = await call("POST", "/api/auth/google", { credential: "aaa.bbb.ccc" });
  assert.strictEqual(res.status, 401, JSON.stringify(res.body));
});

server.close();
console.log(failed ? "\ngoogle-verify-check FAILED" : "\ngoogle-verify-check passed");
process.exit(failed ? 1 : 0);
