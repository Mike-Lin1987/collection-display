import { describe, expect, it } from "vitest";
import { getOpenAIConfigStatus } from "./openai-config";

describe("OpenAI configuration", () => {
  it("returns a readable missing-key status without creating a client", () => {
    const previous = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      expect(getOpenAIConfigStatus()).toEqual({
        configured: false,
        message: "OPENAI_API_KEY is not configured.",
      });
    } finally {
      if (previous) process.env.OPENAI_API_KEY = previous;
    }
  });
});
