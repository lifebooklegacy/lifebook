import assert from "assert";
import fs from "fs";
import path from "path";
import os from "os";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lifebook-acl-"));
process.chdir(tmpDir);
process.env.LIFEBOOK_DB_PATH = path.join(tmpDir, "db.json");
process.env.LIFEBOOK_SKIP_AUTOSTART = "1";
process.env.SESSION_SECRET = "test-secret-acl";

const serverModule = await import("../server");
const app: any = (serverModule as any).default;
const resetAuthRateLimiter: () => void = (serverModule as any).resetAuthRateLimiterForTests;

const server = app.listen(0);
const base = `http://127.0.0.1:${(server.address() as any).port}`;

async function call(method: string, url: string, body?: any, token?: string) {
  const res = await fetch(base + url, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json: any = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, body: json };
}

async function register(name: string, email: string, role?: string) {
  resetAuthRateLimiter();
  const reg = await call("POST", "/api/auth/register", { name, email, password: "Sup3rSecret!", dob: "1990-01-01" });
  assert.strictEqual(reg.status, 201, JSON.stringify(reg.body));
  if (role) {
    const db = JSON.parse(fs.readFileSync(process.env.LIFEBOOK_DB_PATH as string, "utf-8"));
    db.users.find((u: any) => u.email === email).role = role;
    fs.writeFileSync(process.env.LIFEBOOK_DB_PATH as string, JSON.stringify(db, null, 2));
  }
  resetAuthRateLimiter();
  const login = await call("POST", "/api/auth/login", { email, password: "Sup3rSecret!" });
  assert.strictEqual(login.status, 200, JSON.stringify(login.body));
  return login.body.id as string;
}

let passed = 0;
const check = (name: string, fn: () => Promise<void>) => fn().then(() => { passed++; console.log(`PASS: ${name}`); });

const userToken = await register("User A", "a@example.com");
const adminToken = await register("Admin A", "admina@example.com", "admin");

// guest session
const me = await call("GET", "/api/auth/current-user", undefined, userToken);
const legacyKey = me.body.legacyKey;
resetAuthRateLimiter();
const g = await call("POST", "/api/auth/family-login", { legacyKey, familyMemberName: "Guest" });
assert.strictEqual(g.status, 200);
const guestToken = g.body.id as string;

const protectedGets = [
  "/api/dashboard/stats","/api/memories","/api/timeline","/api/messages","/api/family","/api/documents","/api/stories",
  "/api/chat/history","/api/chat/preferences","/api/notifications","/api/search?q=x","/api/settings/email-config",
  "/api/subscription/current","/api/billing/summary","/api/family-workspace","/api/organization/workspace","/api/ads","/api/autobiography"
];
for (const url of protectedGets) {
  await check(`unauth GET ${url} -> 401`, async () => {
    const res = await call("GET", url);
    assert.strictEqual(res.status, 401, `${url} got ${res.status}`);
  });
}

const protectedWrites: Array<[string,string,any]> = [
  ["POST","/api/memories",{title:"t",description:"d",date:"2020-01-01"}],
  ["POST","/api/timeline",{title:"t",date:"2020-01-01",category:"milestone"}],
  ["POST","/api/family",{name:"n",relationship:"r"}],
  ["POST","/api/documents",{title:"t",category:"Will",fileUrl:"/uploads/x.pdf"}],
  ["POST","/api/story/generate",{biographyLength:"short"}],
  ["POST","/api/chat",{message:"hi"}],
  ["PUT","/api/settings/profile",{name:"x"}],
  ["POST","/api/settings/legacy-key/regenerate",{}],
  ["POST","/api/subscription/cancel",{}],
  ["POST","/api/ads/ad_x/click",{}],
  ["POST","/api/ads",{title:"t"}],
];
for (const [m, url, body] of protectedWrites) {
  await check(`unauth ${m} ${url} -> 401`, async () => {
    const res = await call(m, url, body);
    assert.strictEqual(res.status, 401, `${m} ${url} got ${res.status}`);
  });
}

await check("unknown API route denied (no auth bypass)", async () => {
  const res = await call("GET", "/api/nope-does-not-exist");
  assert.strictEqual(res.status, 404);
  const res2 = await call("GET", "/api/nope-does-not-exist", undefined, userToken);
  assert.strictEqual(res2.status, 404);
});

await check("admin metrics/revenue forbidden for non-admin, allowed for admin", async () => {
  assert.strictEqual((await call("GET", "/api/admin/metrics", undefined, userToken)).status, 403);
  assert.strictEqual((await call("GET", "/api/admin/revenue", undefined, userToken)).status, 403);
  assert.strictEqual((await call("GET", "/api/admin/metrics", undefined, adminToken)).status, 200);
  assert.strictEqual((await call("GET", "/api/admin/revenue", undefined, adminToken)).status, 200);
});

await check("guest (view-only) cannot mutate or access owner-only endpoints", async () => {
  const blocked: Array<[string,string,any?]> = [
    ["POST","/api/memories",{title:"t",description:"d",date:"2020-01-01"}],
    ["DELETE","/api/memories/mem_x",undefined],
    ["PUT","/api/settings/profile",{name:"x"}],
    ["POST","/api/settings/legacy-key/regenerate",{}],
    ["GET","/api/billing/summary",undefined],
    ["GET","/api/subscription/current",undefined],
    ["GET","/api/admin/metrics",undefined],
    ["GET","/api/settings/email-config",undefined],
    ["GET","/api/chat/history",undefined],
    ["POST","/api/ads/ad_x/click",{}],
  ];
  for (const [m, url, body] of blocked) {
    const res = await call(m, url, body, guestToken);
    assert.strictEqual(res.status, 403, `guest ${m} ${url} got ${res.status}`);
  }
});

await check("guest can read allowed shared content", async () => {
  for (const url of ["/api/memories","/api/timeline","/api/documents","/api/stories","/api/family","/api/messages","/api/dashboard/stats"]) {
    const res = await call("GET", url, undefined, guestToken);
    assert.strictEqual(res.status, 200, `guest GET ${url} got ${res.status}`);
  }
});

await check("user cannot read/modify another user's memory (IDOR)", async () => {
  const mem = await call("POST", "/api/memories", { title:"Secret", description:"x", date:"2020-01-01" }, userToken);
  assert.strictEqual(mem.status, 201);
  const id = mem.body.id;
  const tokenB = await register("User B", "b@example.com");
  assert.strictEqual((await call("GET", "/api/memories", undefined, tokenB)).body.find((m:any)=>m.id===id), undefined);
  assert.strictEqual((await call("PUT", `/api/memories/${id}`, { title:"hacked" }, tokenB)).status, 404);
  assert.strictEqual((await call("DELETE", `/api/memories/${id}`, undefined, tokenB)).status, 404);
  // owner still has it
  assert.strictEqual((await call("GET", "/api/memories", undefined, userToken)).body.some((m:any)=>m.id===id), true);
});

await check("privileged actions require admin role server-side", async () => {
  assert.strictEqual((await call("POST", "/api/user/role", { role: "admin" }, userToken)).status, 403);
  assert.strictEqual((await call("POST", "/api/ads", { title: "x" }, userToken)).status, 403);
});

server.close();
console.log(`\nACCESS CONTROL CHECK PASSED (${passed} checks)`);
