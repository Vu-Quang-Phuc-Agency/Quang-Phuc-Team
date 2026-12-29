import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { extractSuggestedPrompt, generatePromptChatReply, stripPromptBlock } from "@/lib/ai-chat";

afterEach(() => {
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
          outputs: [
            {
              type: "text",
              text: "Đây là prompt của bạn:\n```prompt\ndreamy neon Saigon street at night, rain reflections, 9:16\n```",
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
});
