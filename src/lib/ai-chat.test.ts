import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  checkChatProvider,
  extractSuggestedPrompt,
  generatePromptChatReply,
  plainChatText,
  stripPromptBlock,
  trimContext,
} from "@/lib/ai-chat";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("extractSuggestedPrompt & stripPromptBlock", () => {
  it("extracts the fenced prompt block and cleans surrounding prose", () => {
    const reply = [
      "Mình đã viết lại prompt 9:16 ánh sáng điện ảnh cho bạn:",
      "",
      "```prompt",
      "cinematic portrait of a young Vietnamese woman in Hanoi autumn, golden hour, 9:16 vertical, ultra detailed",
      "```",
      "",
      "Bạn bấm Tạo ảnh ngay bên dưới nhé.",
    ].join("\n");

    expect(extractSuggestedPrompt(reply)).toBe(
      "cinematic portrait of a young Vietnamese woman in Hanoi autumn, golden hour, 9:16 vertical, ultra detailed",
    );
    expect(stripPromptBlock(reply)).toBe(
      "Mình đã viết lại prompt 9:16 ánh sáng điện ảnh cho bạn:\n\nBạn bấm Tạo ảnh ngay bên dưới nhé.",
    );
  });

  it("returns null when no prompt block is present", () => {
    expect(extractSuggestedPrompt("Bạn muốn ảnh phong cách anime hay chụp thật?")).toBeNull();
  });
});

describe("generatePromptChatReply", () => {
  it("rejects cleanly when no provider keys are configured", async () => {
    await expect(
      generatePromptChatReply({
        messages: [{ role: "user", content: "viết prompt ảnh hoàng hôn" }],
        keys: { groqApiKey: "", geminiApiKey: "", openrouterApiKey: "" },
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("uses Groq first and automatically falls back to Gemini on 429 rate limits", async () => {
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("api.groq.com")) {
        return new Response("rate limited", { status: 429 });
      }
      if (url.includes("generativelanguage.googleapis.com")) {
        return Response.json({
          status: "completed",
          steps: [
            { type: "thought", content: [{ type: "text", text: "không được hiện" }] },
            {
              type: "model_output",
              content: [
                {
                  type: "text",
                  text: "Đây là prompt của bạn:\n```prompt\ndreamy neon Saigon street at night, rain reflections, 9:16\n```",
                },
              ],
            },
          ],
        });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await generatePromptChatReply({
      messages: [{ role: "user", content: "ảnh Sài Gòn mưa đêm neon" }],
      keys: { groqApiKey: "gsk_test", geminiApiKey: "AIza_test", openrouterApiKey: "sk-or-test" },
    });

    expect(res.provider).toBe("gemini");
    expect(res.content).not.toContain("không được hiện");
    expect(res.suggestedPrompt).toBe("dreamy neon Saigon street at night, rain reflections, 9:16");
    // OpenRouter should not be called once Gemini succeeds.
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("openrouter.ai"))).toBe(false);
  });

  it("falls through Groq and Gemini to OpenRouter when both fail", async () => {
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("openrouter.ai")) {
        return Response.json({
          choices: [{ message: { content: "```prompt\nminimalist coffee cup on wooden desk, soft daylight\n```" } }],
        });
      }
      return new Response("down", { status: 503 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await generatePromptChatReply({
      messages: [{ role: "user", content: "ly cà phê bàn gỗ" }],
      keys: { groqApiKey: "gsk_test", geminiApiKey: "AIza_test", openrouterApiKey: "sk-or-test" },
    });

    expect(res.provider).toBe("openrouter");
    expect(res.suggestedPrompt).toBe("minimalist coffee cup on wooden desk, soft daylight");
  });

  it("asks the next provider straight away when one hangs", async () => {
    vi.useFakeTimers();
    const asked: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        const host = new URL(String(input)).host;
        asked.push(host);
        if (host !== "api.groq.com") return Response.json({ choices: [{ message: { content: "Chào bạn" } }] });
        vi.setSystemTime(Date.now() + 25_000); // the request timed out
        throw new DOMException("timed out", "TimeoutError");
      }),
    );
    const reply = await generatePromptChatReply({
      messages: [{ role: "user", content: "xin chào" }],
      keys: { groqApiKey: "g", geminiApiKey: "", openrouterApiKey: "o" },
    });
    expect(asked).toEqual(["api.groq.com", "openrouter.ai"]);
    expect(reply.provider).toBe("openrouter");
  });

  it("skips a retired Groq model and hides printed reasoning", async () => {
    const models: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body)) as { model: string; max_completion_tokens: number };
        models.push(body.model);
        if (models.length === 1) return Response.json({ error: { code: "model_not_found" } }, { status: 404 });
        return Response.json({ choices: [{ message: { content: "<think>nghĩ</think>Xong rồi nhé" } }] });
      }),
    );
    const res = await generatePromptChatReply({
      messages: [{ role: "user", content: "chào" }],
      keys: { groqApiKey: "gsk_test", geminiApiKey: "", openrouterApiKey: "" },
    });
    expect(models).toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
    expect(res.content).toBe("Xong rồi nhé");
  });

  it("sends a conversation to Gemini as steps and keeps nothing stored there", async () => {
    let sent: unknown;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL, init?: RequestInit) => {
        sent = JSON.parse(String(init?.body));
        return Response.json({ steps: [{ type: "model_output", content: [{ type: "text", text: "ok nhé" }] }] });
      }),
    );
    await generatePromptChatReply({
      messages: [
        { role: "user", content: "một" },
        { role: "assistant", content: "hai" },
        { role: "user", content: "ba" },
      ],
      keys: { groqApiKey: "", geminiApiKey: "AIza_test", openrouterApiKey: "" },
    });
    expect(sent).toMatchObject({
      store: false,
      input: [
        { type: "user_input", content: [{ type: "text", text: "một" }] },
        { type: "model_output", content: [{ type: "text", text: "hai" }] },
        { type: "user_input", content: [{ type: "text", text: "ba" }] },
      ],
    });
  });

  it("names the wrong key instead of blaming the free quota", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ error: { code: 400, details: [{ reason: "API_KEY_INVALID" }] } }, { status: 400 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const keys = { groqApiKey: "", geminiApiKey: "sai", openrouterApiKey: "" };
    await expect(generatePromptChatReply({ messages: [{ role: "user", content: "chào" }], keys })).rejects.toThrow(
      /Khóa Gemini không đúng/,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await expect(checkChatProvider("gemini", keys)).resolves.toMatchObject({ ok: false });
    await expect(checkChatProvider("groq", keys)).resolves.toEqual({ ok: false, message: "Chưa có khóa." });
  });
});

describe("trimContext", () => {
  it("keeps the newest turns within the budget and starts with the member", () => {
    const turns = [
      { role: "user" as const, content: "a".repeat(60) },
      { role: "assistant" as const, content: "b".repeat(60) },
      { role: "user" as const, content: "c".repeat(60) },
    ];
    expect(trimContext(turns, 1000)).toHaveLength(3);
    expect(trimContext(turns, 130).map((t) => t.content[0])).toEqual(["c"]);
    expect(trimContext(turns, 10).map((t) => t.content[0])).toEqual(["c"]);
  });
});

describe("sample pictures", () => {
  const image = { base64: "aGVsbG8gd29ybGQgaW1hZ2U=", mimeType: "image/jpeg" };
  const turn = { role: "user" as const, content: "Viết prompt giống ảnh này", images: [image] };
  const answer = "Ảnh mẫu: cô gái dưới mưa.\n```prompt\ngirl in the rain, neon lights, 9:16\n```";

  it("asks only Groq's picture-reading model and sends the picture with the text", async () => {
    const bodies: Array<{ model: string; messages: Array<{ content: unknown }> }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL, init?: RequestInit) => {
        bodies.push(JSON.parse(String(init?.body)));
        return Response.json({ choices: [{ message: { content: answer } }] });
      }),
    );
    const reply = await generatePromptChatReply({
      messages: [turn],
      keys: { groqApiKey: "gsk_test", geminiApiKey: "", openrouterApiKey: "" },
    });
    expect(reply.suggestedPrompt).toBe("girl in the rain, neon lights, 9:16");
    expect(bodies.map((body) => body.model)).toEqual(["qwen/qwen3.8-27b"]);
    expect(bodies[0]!.messages.at(-1)!.content).toEqual([
      { type: "text", text: "Viết prompt giống ảnh này" },
      { type: "image_url", image_url: { url: `data:image/jpeg;base64,${image.base64}` } },
    ]);
  });

  it("puts the picture after the text for Gemini", async () => {
    let body: { input: Array<{ content: unknown[] }> } | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL, init?: RequestInit) => {
        body = JSON.parse(String(init?.body));
        return Response.json({ outputs: [{ type: "text", text: answer }] });
      }),
    );
    await generatePromptChatReply({
      messages: [turn],
      keys: { groqApiKey: "", geminiApiKey: "AIza_test", openrouterApiKey: "" },
    }).catch(() => undefined);
    expect(body!.input.at(-1)!.content).toEqual([
      { type: "text", text: "Viết prompt giống ảnh này" },
      { type: "image", data: image.base64, mime_type: "image/jpeg" },
    ]);
  });
});

describe("many sample pictures", () => {
  const image = { base64: "aGVsbG8gd29ybGQgaW1hZ2U=", mimeType: "image/jpeg" };
  const turn = { role: "user" as const, content: "So sánh 4 ảnh", images: [image, image, image, image] };

  it("skips Groq above 3 pictures and sends them all to Gemini", async () => {
    const urls: string[] = [];
    let body: { input: Array<{ content: unknown[] }> } | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL, init?: RequestInit) => {
        urls.push(String(url));
        body = JSON.parse(String(init?.body));
        return Response.json({ outputs: [{ type: "text", text: "ok" }] });
      }),
    );
    await generatePromptChatReply({
      messages: [turn],
      keys: { groqApiKey: "gsk_test", geminiApiKey: "AIza_test", openrouterApiKey: "" },
    }).catch(() => undefined);
    expect(urls.some((url) => url.includes("groq"))).toBe(false);
    expect(body!.input.at(-1)!.content).toHaveLength(5);
  });

  it("says a Gemini key is needed when only Groq is set up", async () => {
    await expect(
      generatePromptChatReply({
        messages: [turn],
        keys: { groqApiKey: "gsk_test", geminiApiKey: "", openrouterApiKey: "" },
      }),
    ).rejects.toThrow("cần khóa Gemini");
  });
});

describe("plainChatText", () => {
  it("drops bold marks, star bullets and headings but keeps the prompt block", () => {
    const text = "## Ảnh mẫu\n*   **Chủ thể:** cô gái\n* **Màu:** xanh\n```prompt\na **bold** girl\n```";
    expect(plainChatText(text)).toBe("Ảnh mẫu\n- Chủ thể: cô gái\n- Màu: xanh\n```prompt\na bold girl\n```");
  });
});
