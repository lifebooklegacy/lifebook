/**
 * Self-check for server/groq-adapter.ts (assert-based, no framework).
 * Run: npx tsx test/groq-adapter-check.ts
 */
import assert from "assert";

process.env.GROQ_BASE_URL = "http://127.0.0.1:0"; // unreachable; never contacted
const { createGroqClient } = await import("../server/groq-adapter");

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

let captured: any = null;
let canned: any = {
  ok: true,
  status: 200,
  text: async () => "",
  json: async () => ({ choices: [{ message: { content: "hello" } }] }),
};
(globalThis as any).fetch = async (url: any, init: any) => {
  captured = { url, init };
  return canned;
};

const client = createGroqClient("gsk_test_key");
const lastBody = () => JSON.parse(captured.init.body);

await check("hits /chat/completions with Bearer auth and model", async () => {
  const res = await client.models.generateContent({ contents: "hi", model: "llama-3.3-70b-versatile" });
  assert.strictEqual(res.text, "hello");
  assert.ok(captured.url.endsWith("/chat/completions"), captured.url);
  assert.strictEqual(captured.init.headers.Authorization, "Bearer gsk_test_key");
  assert.strictEqual(lastBody().model, "llama-3.3-70b-versatile");
  assert.deepStrictEqual(lastBody().messages, [{ role: "user", content: "hi" }]);
});

await check("systemInstruction and responseSchema map to system message + json_object", async () => {
  await client.models.generateContent({
    contents: "write",
    config: {
      systemInstruction: "Be warm.",
      responseMimeType: "application/json",
      responseSchema: { type: "OBJECT", properties: { title: { type: "STRING" } } },
      maxOutputTokens: 128,
    },
    model: "m",
  });
  const body = lastBody();
  assert.strictEqual(body.messages[0].role, "system");
  assert.ok(body.messages[0].content.includes("Be warm."));
  assert.ok(body.messages[0].content.includes("JSON"));
  assert.deepStrictEqual(body.response_format, { type: "json_object" });
  assert.strictEqual(body.max_tokens, 128);
});

await check("inlineData vision parts map to image_url data URI", async () => {
  await client.models.generateContent({
    contents: { parts: [{ inlineData: { mimeType: "image/png", data: "QUJD" } }, { text: "describe" }] },
    model: "vision-m",
  });
  assert.deepStrictEqual(lastBody().messages[0].content, [
    { type: "image_url", image_url: { url: "data:image/png;base64,QUJD" } },
    { type: "text", text: "describe" },
  ]);
});

await check("chats.create maps model role to assistant and appends user message", async () => {
  const chat = client.chats.create({
    model: "m",
    config: { systemInstruction: "sys" },
    history: [
      { role: "user", parts: [{ text: "q1" }] },
      { role: "model", parts: [{ text: "a1" }] },
    ],
  });
  await chat.sendMessage({ message: "q2" });
  assert.deepStrictEqual(lastBody().messages, [
    { role: "system", content: "sys" },
    { role: "user", content: "q1" },
    { role: "assistant", content: "a1" },
    { role: "user", content: "q2" },
  ]);
});

await check("HTTP error surfaces as thrown Error with status", async () => {
  canned = { ok: false, status: 401, text: async () => "Invalid API Key", json: async () => ({}) };
  await assert.rejects(() => client.models.generateContent({ contents: "x", model: "m" }), /401/);
});

console.log(`\n${passed} checks passed${process.exitCode ? " (with failures above)" : ""}`);
if (process.exitCode) process.exit(1);
