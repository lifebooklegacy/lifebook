/**
 * Message Capsule schedule-button browser check (no dependencies — headless Chrome via CDP).
 *
 * Reproduces the reported bug: open Messages → Compose → fill the capsule form →
 * click "Schedule Message Capsule" → the capsule must actually be created
 * (POST /api/messages 201, modal closes, card appears) with no page errors.
 *
 * Expects the app running on :3000 (same convention as browser-qa.mjs).
 * Usage: node test/capsule-schedule-qa.mjs
 */
import { spawn } from "child_process";
import { tmpdir } from "os";
import { join } from "path";

const APP = "http://localhost:3000";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
function check(name, cond, detail = "") {
  console.log((cond ? "PASS" : "FAIL") + ": " + name + (cond ? "" : " — " + detail));
  if (!cond) failures.push(name);
}

// ---------------------------------------------------------------- CDP plumbing
let ws, msgId = 0;
const pending = new Map();
const sessionHandlers = new Map();

function onMessage(raw) {
  const msg = JSON.parse(raw);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  } else if (msg.method && msg.sessionId) {
    const hs = sessionHandlers.get(msg.sessionId);
    if (hs) for (const h of hs) h(msg.method, msg.params);
  }
}

function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const v = await (await fetch("http://127.0.0.1:9222/json/version")).json();
      ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
      ws.onmessage = (e) => onMessage(e.data);
      return;
    } catch { await sleep(250); }
  }
  throw new Error("Could not connect to Chrome DevTools on :9222");
}

async function newPage(width, height) {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const handlers = new Set();
  sessionHandlers.set(sessionId, handlers);
  const page = {
    sessionId,
    send: (m, p) => send(m, p, sessionId),
    on: (h) => handlers.add(h),
    pageErrors: [],
    consoleErrors: [],
    posts: [], // {url, status}
  };
  page.on((method, p) => {
    if (method === "Runtime.exceptionThrown")
      page.pageErrors.push((p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || "").slice(0, 300));
    if (method === "Runtime.consoleAPICalled" && p.type === "error")
      page.consoleErrors.push(p.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 300));
    if (method === "Network.responseReceived" && p.response.url.includes("/api/messages"))
      page.posts.push({ url: p.response.url.replace(APP, ""), status: p.response.status });
  });
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Network.enable");
  await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  return page;
}

async function evalJs(page, expr) {
  const r = await page.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails)
    throw new Error("page eval failed: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 300));
  return r.result.value;
}

async function goto(page, url, settleMs = 900) {
  await page.send("Page.navigate", { url });
  await sleep(settleMs);
  await evalJs(page, "document.readyState");
  await sleep(settleMs);
}

async function waitFor(page, expr, timeoutMs = 15000) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeoutMs) {
    last = await evalJs(page, expr);
    if (last) return last;
    await sleep(300);
  }
  return last;
}

// React-controlled input setter: set value via the native setter, then dispatch
// the input event so React state actually updates (plain .value assignment is
// swallowed by React's value tracker).
const SET_INPUT = (selector, value) => `(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
})()`;

const clickButton = (text) => `(() => {
  const b = [...document.querySelectorAll("button")].find(x => x.textContent.trim() === ${JSON.stringify(text)});
  if (!b) return false;
  b.click();
  return true;
})()`;

async function closePage(p) {
  try {
    const info = await send("Target.getTargetInfo", { sessionId: p.sessionId });
    await send("Target.closeTarget", { targetId: info.targetInfo.targetId });
  } catch { /* harmless */ }
  sessionHandlers.delete(p.sessionId);
}

// --------------------------------------------------------------------- main
async function main() {
  const userDataDir = join(tmpdir(), "lifebook-capsule-qa-" + Date.now());
  const chrome = spawn(CHROME, [
    "--headless=new", "--remote-debugging-port=9222", "--no-first-run",
    "--no-default-browser-check", "--disable-gpu", `--user-data-dir=${userDataDir}`,
    "--window-size=1440,900", "about:blank",
  ], { stdio: "ignore" });
  try {
    await connect();

    // Seed a fresh user through the real API
    const stamp = Date.now();
    const reg = await fetch(`${APP}/api/auth/register`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Capsule QA", email: `capsule.qa.${stamp}@lifebook.test`, password: "qa-password-123", dob: "1980-01-01" }),
    });
    check("seed QA user via /api/auth/register", reg.ok, "status " + reg.status);
    const userId = (await reg.json()).id;

    const p = await newPage(1440, 900);
    await goto(p, APP + "/");
    await evalJs(p, `localStorage.setItem("lifebook_userId", ${JSON.stringify(userId)}); "ok"`);
    await goto(p, APP + "/");

    // Navigate to Messages tab
    const navOk = await waitFor(p, `(() => {
      const b = [...document.querySelectorAll("button")].find(x => x.textContent.trim() === "Messages");
      if (!b) return false;
      b.click();
      return true;
    })()`, 20000);
    check("open Messages tab", !!navOk, "sidebar Messages button not found");

    const heading = await waitFor(p, `document.body.innerText.includes("Legacy Messages Capsule")`, 15000);
    check("Messages screen rendered", !!heading, "Legacy Messages Capsule heading missing");

    // Open the compose modal
    const opened = await waitFor(p, `(() => {
      const b = [...document.querySelectorAll("button")].find(x => /Schedule Message/.test(x.textContent));
      if (!b) return false;
      b.click();
      return true;
    })()`, 10000);
    check("compose modal opens", !!opened, "Schedule Message button not found");
    await sleep(500);

    const formUp = await waitFor(p, `!!document.querySelector("form")`, 8000);
    check("capsule form visible", !!formUp, "no <form> after clicking Schedule Message");

    // Fill the form
    const fills = [
      ['input[placeholder*="21st birthday"]', "QA Capsule " + stamp],
      ['input[placeholder*="Granddaughter Chloe"]', "User B"],
      ['input[type="email"]', `user.b.${stamp}@example.com`],
      ["textarea", "Hello from user A — browser QA capsule."],
    ];
    let allFilled = true;
    for (const [sel, val] of fills) {
      const ok = await evalJs(p, SET_INPUT(sel, val));
      if (!ok) { allFilled = false; console.log("  could not fill: " + sel); }
    }
    check("form fields filled", allFilled, "some selectors not found");
    await sleep(300);

    // Click "Schedule Message Capsule"
    const before = p.posts.length;
    const clicked = await evalJs(p, clickButton("Schedule Message Capsule"));
    check("submit button clicked", !!clicked, "Schedule Message Capsule button not found");
    await sleep(2500);

    // Observations
    const posts = p.posts.slice(before);
    const createPost = posts.find(r => r.url === "/api/messages" && r.status === 201);
    check("POST /api/messages answered 201", !!createPost, "requests seen: " + JSON.stringify(posts));
    const modalClosed = await evalJs(p, `!document.querySelector("form")`);
    check("modal closed after successful schedule", !!modalClosed, "form still open after submit");
    const cardShown = await evalJs(p, `document.body.innerText.includes("QA Capsule ${stamp}")`);
    check("new capsule card appears in list", !!cardShown, "created capsule not visible in grid");

    // In-modal error visibility: if the request failed, an error must be visible
    // while the modal is still open (error banner lives behind the modal today).
    const errorBannerVisible = await evalJs(p, `(() => {
      const modal = document.querySelector("form")?.closest(".fixed");
      if (!modal) return "no-modal";
      return /error|couldn|failed|invalid/i.test(modal.innerText) ? "in-modal" : "none";
    })()`);
    console.log("  in-modal error visibility:", errorBannerVisible);

    // ---- Failure-path visibility: when the API rejects the submit, the user
    // must SEE why inside the open modal (the page-level banner sits behind it).
    await p.send("Network.setBlockedURLs", { urls: ["*/api/messages"] });
    const reopened = await evalJs(p, clickButton("Schedule Message")) || await evalJs(p, clickButton("Compose First Legacy Message"));
    await sleep(500);
    if (reopened) {
      for (const [sel, val] of fills) await evalJs(p, SET_INPUT(sel, val));
      await sleep(300);
      await evalJs(p, clickButton("Schedule Message Capsule"));
      await sleep(2000);
      const feedback = await evalJs(p, `(() => {
        const form = document.querySelector("form");
        if (!form) return { modalClosed: true };
        const modal = form.closest(".fixed");
        return { modalClosed: false, visible: modal ? /fail|error|couldn|invalid|network/i.test(modal.innerText) : false };
      })()`);
      check("failed submit shows an error inside the open modal",
        feedback.modalClosed === true || feedback.visible === true,
        "silent failure: modal stayed open with no visible error — button appears dead");
    } else {
      check("reopen compose form for failure-path test", false, "could not reopen the form");
    }
    await p.send("Network.setBlockedURLs", { urls: [] });

    check("no uncaught page exceptions", p.pageErrors.length === 0, JSON.stringify(p.pageErrors.slice(0, 3)));
    check("no console errors", p.consoleErrors.length === 0, JSON.stringify(p.consoleErrors.slice(0, 3)));

    await closePage(p);
  } finally {
    try { chrome.kill(); } catch { /* ignore */ }
  }

  console.log(failures.length ? `\nCAPSULE SCHEDULE QA FAILED (${failures.length})` : "\nCAPSULE SCHEDULE QA PASSED");
  process.exit(failures.length ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
