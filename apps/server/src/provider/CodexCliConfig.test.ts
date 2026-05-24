import { describe, expect, it } from "vitest";

import {
  buildCodexCliConfigOverrides,
  codexCliConfigArgs,
  readCodexApiKey,
} from "./CodexCliConfig.ts";

describe("Codex CLI config", () => {
  it("maps OpenAI-compatible base URLs to a Codex HTTP responses provider", () => {
    expect(
      buildCodexCliConfigOverrides(
        { openAIBaseUrl: "https://router.example.com/v1" },
        {},
        { forceApiAuth: true },
      ),
    ).toEqual([
      'model_provider="t3_openai_compatible"',
      'model_providers.t3_openai_compatible={ name = "T3 OpenAI-Compatible", base_url = "https://router.example.com/v1", env_key = "OPENAI_API_KEY", wire_api = "responses" }',
      'forced_login_method="api"',
      'cli_auth_credentials_store="file"',
    ]);
  });

  it("omits default base URL overrides", () => {
    expect(buildCodexCliConfigOverrides({ openAIBaseUrl: "" }, {})).toEqual([]);
  });

  it("converts config overrides to repeated Codex CLI args", () => {
    expect(codexCliConfigArgs(['model_provider="t3_openai_compatible"'])).toEqual([
      "--config",
      'model_provider="t3_openai_compatible"',
    ]);
  });

  it("prefers CODEX_API_KEY while accepting OPENAI_API_KEY", () => {
    expect(readCodexApiKey({ OPENAI_API_KEY: " sk-openai " })).toBe("sk-openai");
    expect(readCodexApiKey({ OPENAI_API_KEY: "sk-openai", CODEX_API_KEY: "sk-codex" })).toBe(
      "sk-codex",
    );
  });
});
