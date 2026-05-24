import { describe, expect, it } from "vitest";

import {
  createAnthropicProviderEnvironment,
  createOpenAIProviderEnvironment,
  DEFAULT_ANTHROPIC_BASE_URL,
  DEFAULT_OPENAI_BASE_URL,
  getAnthropicBaseUrl,
  getOpenAIBaseUrl,
} from "./ProviderBaseUrl.ts";

describe("provider base URL resolution", () => {
  it("uses built-in defaults when no setting or environment override is present", () => {
    expect(getAnthropicBaseUrl({ anthropicBaseUrl: "" }, {})).toBe(DEFAULT_ANTHROPIC_BASE_URL);
    expect(getOpenAIBaseUrl({ openAIBaseUrl: "" }, {})).toBe(DEFAULT_OPENAI_BASE_URL);
  });

  it("uses environment variables when settings are empty", () => {
    expect(
      getAnthropicBaseUrl(
        { anthropicBaseUrl: "" },
        { ANTHROPIC_BASE_URL: " https://anthropic-gateway.example.com// " },
      ),
    ).toBe("https://anthropic-gateway.example.com");
    expect(
      getOpenAIBaseUrl(
        { openAIBaseUrl: "" },
        { OPENAI_BASE_URL: " https://openai-gateway.example.com/v1// " },
      ),
    ).toBe("https://openai-gateway.example.com/v1");
  });

  it("uses settings before environment variables", () => {
    expect(
      getAnthropicBaseUrl(
        { anthropicBaseUrl: "https://settings.example.com" },
        { ANTHROPIC_BASE_URL: "https://env.example.com" },
      ),
    ).toBe("https://settings.example.com");
    expect(
      getOpenAIBaseUrl(
        { openAIBaseUrl: "https://settings.example.com/v1" },
        { OPENAI_BASE_URL: "https://env.example.com/v1" },
      ),
    ).toBe("https://settings.example.com/v1");
  });

  it("accepts localhost http endpoints and rejects remote http endpoints", () => {
    expect(
      getAnthropicBaseUrl(
        { anthropicBaseUrl: "" },
        { ANTHROPIC_BASE_URL: "http://localhost:8080" },
      ),
    ).toBe("http://localhost:8080");
    expect(() =>
      getOpenAIBaseUrl({ openAIBaseUrl: "" }, { OPENAI_BASE_URL: "http://gateway.example.com/v1" }),
    ).toThrow("Remote provider base URLs must use https://.");
  });

  it("materializes resolved base URLs into provider environments", () => {
    expect(
      createAnthropicProviderEnvironment(
        { anthropicBaseUrl: "https://anthropic.example.com" },
        { PATH: "/bin" },
      ),
    ).toMatchObject({
      PATH: "/bin",
      ANTHROPIC_BASE_URL: "https://anthropic.example.com",
    });
    expect(
      createOpenAIProviderEnvironment({ openAIBaseUrl: "https://openai.example.com/v1" }, {}),
    ).toMatchObject({
      OPENAI_BASE_URL: "https://openai.example.com/v1",
    });
  });
});
