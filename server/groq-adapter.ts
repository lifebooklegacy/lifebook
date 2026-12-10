/**
 * Minimal Groq adapter — OpenAI-compatible REST /chat/completions.
 *
 * Exposes the same `models.generateContent({ contents, config, model })` and
 * `chats.create({ model, config, history })` surface that server.ts uses for
 * Gemini, so switching providers is a single decision in `getAiClient()`.
 */
const GROQ_BASE_URL = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";

function partsToGroqContent(parts: any[]): string | any[] {
  const hasImage = parts.some((p) => p?.inlineData);
  if (!hasImage) {
    return parts.map((p) => p?.text ?? "").join("");
  }
  return parts
    .map((p) => {
      if (p?.inlineData) {
        const { mimeType, data } = p.inlineData;
        return { type: "image_url", image_url: { url: `data:${mimeType};base64,${data}` } };
      }
      if (p?.text !== undefined) {
        return { type: "text", text: String(p.text) };
      }
      return null;
    })
    .filter(Boolean);
}

export function toGroqMessages(contents: any, config?: any): any[] {
  const messages: any[] = [];
  const systemParts: string[] = [];
  if (config?.systemInstruction) systemParts.push(String(config.systemInstruction));
  if (config?.responseMimeType === "application/json") {
    systemParts.push(
      config?.responseSchema
        ? `Respond ONLY with valid JSON matching this schema:\n${JSON.stringify(config.responseSchema)}`
        : "Respond ONLY with valid JSON."
    );
  }
  if (systemParts.length) {
    messages.push({ role: "system", content: systemParts.join("\n\n") });
  }

  const items = Array.isArray(contents)
    ? contents
    : typeof contents === "string"
      ? [{ role: "user", parts: [{ text: contents }] }]
      : [contents];

  for (const item of items) {
    if (typeof item === "string") {
      messages.push({ role: "user", content: item });
      continue;
    }
    const role = item?.role === "model" ? "assistant" : (item?.role || "user");
    const parts = item?.parts ?? (item?.text !== undefined ? [{ text: item.text }] : []);
    messages.push({ role, content: partsToGroqContent(parts) });
  }
  return messages;
}

export function createGroqClient(apiKey: string) {
  const models = {
    async generateContent({ contents, config, model }: any) {
      const body: any = {
        model,
        messages: toGroqMessages(contents, config),
        temperature: config?.temperature ?? (config?.responseMimeType === "application/json" ? 0.4 : 0.7),
      };
      if (config?.maxOutputTokens) body.max_tokens = config.maxOutputTokens;
      if (config?.responseMimeType === "application/json") {
        body.response_format = { type: "json_object" };
      }

      const res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`Groq request failed: ${res.status} ${errText}`);
      }

      const data: any = await res.json();
      const text = data?.choices?.[0]?.message?.content ?? "";
      return { text };
    },
  };

  return {
    models,
    chats: {
      create({ model, config, history }: any) {
        return {
          async sendMessage({ message }: { message: string }) {
            return models.generateContent({
              model,
              config,
              contents: [...(history || []), { role: "user", parts: [{ text: message }] }],
            });
          },
        };
      },
    },
  };
}
