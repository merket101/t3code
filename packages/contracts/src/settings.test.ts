import { describe, expect, it } from "vitest";
import * as Schema from "effect/Schema";

import { ProviderInstanceId } from "./providerInstance.ts";
import {
  ClientSettingsSchema,
  DEFAULT_CLIENT_SETTINGS,
  DEFAULT_PROVIDER_INSTANCES,
  DEFAULT_SERVER_SETTINGS,
  ServerSettings,
  ServerSettingsPatch,
} from "./settings.ts";

const decodeServerSettings = Schema.decodeUnknownSync(ServerSettings);
const decodeServerSettingsPatch = Schema.decodeUnknownSync(ServerSettingsPatch);
const encodeServerSettings = Schema.encodeSync(ServerSettings);
const decodeClientSettings = Schema.decodeUnknownSync(ClientSettingsSchema);

describe("ClientSettings appearance", () => {
  it("defaults appearance controls to the unchanged visual style", () => {
    expect(DEFAULT_CLIENT_SETTINGS.appearanceTextBrightness).toBe(0);
    expect(DEFAULT_CLIENT_SETTINGS.appearanceContrast).toBe(0);
    expect(decodeClientSettings({}).appearanceTextBrightness).toBe(0);
    expect(decodeClientSettings({}).appearanceContrast).toBe(0);
  });

  it("rejects appearance control values outside the supported range", () => {
    expect(() => decodeClientSettings({ appearanceTextBrightness: -1 })).toThrow();
    expect(() => decodeClientSettings({ appearanceContrast: 101 })).toThrow();
  });
});

describe("ServerSettings.providerInstances (slice-2 invariant)", () => {
  it("defaults to the bundled gateway instances so fresh installs show them", () => {
    expect(DEFAULT_SERVER_SETTINGS.providerInstances).toEqual(DEFAULT_PROVIDER_INSTANCES);
  });

  it("decodes a fully empty config (legacy on-disk shape) without complaint", () => {
    const decoded = decodeServerSettings({});
    expect(decoded.providerInstances).toEqual(DEFAULT_PROVIDER_INSTANCES);
    // Legacy `providers` struct is still hydrated with its per-driver defaults
    // so existing call sites keep working through the migration.
    expect(decoded.providers.codex.enabled).toBe(true);
  });

  it("preserves an explicit empty providerInstances map for users who remove bundled entries", () => {
    const decoded = decodeServerSettings({ providerInstances: {} });
    expect(decoded.providerInstances).toEqual({});
  });

  it("decodes a multi-instance map mixing first-party and fork drivers", () => {
    const decoded = decodeServerSettings({
      providerInstances: {
        codex_personal: {
          driver: "codex",
          displayName: "Codex (personal)",
          config: { homePath: "~/.codex_personal" },
        },
        codex_work: {
          driver: "codex",
          config: { homePath: "~/.codex_work" },
        },
        ollama_local: {
          driver: "ollama",
          displayName: "Ollama (local)",
          config: { endpoint: "http://localhost:11434" },
        },
      },
    });
    const personalId = ProviderInstanceId.make("codex_personal");
    const workId = ProviderInstanceId.make("codex_work");
    const ollamaId = ProviderInstanceId.make("ollama_local");

    expect(decoded.providerInstances[personalId]?.driver).toBe("codex");
    expect(decoded.providerInstances[workId]?.config).toEqual({ homePath: "~/.codex_work" });
    // Critical: a config naming a driver this build does not know about
    // (`ollama` is not in `ProviderDriverKind`) must round-trip without loss.
    // The runtime handles "driver not installed" — the schema must not.
    expect(decoded.providerInstances[ollamaId]?.driver).toBe("ollama");
    expect(decoded.providerInstances[ollamaId]?.config).toEqual({
      endpoint: "http://localhost:11434",
    });
  });

  it("rejects instance keys that violate the slug pattern", () => {
    expect(() =>
      decodeServerSettings({
        providerInstances: { "1bad": { driver: "codex" } },
      }),
    ).toThrow();
  });
});

describe("ServerSettingsPatch.providerInstances", () => {
  it("treats providerInstances as an optional whole-map replacement", () => {
    const patch = decodeServerSettingsPatch({});
    expect(patch.providerInstances).toBeUndefined();

    const replacement = decodeServerSettingsPatch({
      providerInstances: {
        codex_personal: { driver: "codex", config: { homePath: "~/.codex" } },
      },
    });
    expect(replacement.providerInstances).toBeDefined();
    expect(replacement.providerInstances?.[ProviderInstanceId.make("codex_personal")]?.driver).toBe(
      "codex",
    );
  });

  it("preserves a fork-defined driver entry through patch decoding", () => {
    const patch = decodeServerSettingsPatch({
      providerInstances: {
        ollama_local: {
          driver: "ollama",
          config: { endpoint: "http://localhost:11434" },
        },
      },
    });
    const ollamaId = ProviderInstanceId.make("ollama_local");
    expect(patch.providerInstances?.[ollamaId]?.driver).toBe("ollama");
  });
});

describe("ServerSettingsPatch string normalization", () => {
  it("trims string settings while decoding patches", () => {
    const patch = decodeServerSettingsPatch({
      addProjectBaseDirectory: "  ~/Development  ",
      textGenerationModelSelection: { model: "  gpt-5.4-mini  " },
      observability: {
        otlpTracesUrl: "  http://localhost:4318/v1/traces  ",
      },
      providers: {
        codex: {
          binaryPath: "  /opt/homebrew/bin/codex  ",
          homePath: "  ~/.codex  ",
        },
      },
      providerInstances: {
        codex_personal: {
          driver: "  codex  ",
          displayName: "  Codex Personal  ",
          config: { homePath: "  ~/.codex-personal  " },
        },
      },
    });

    expect(patch.addProjectBaseDirectory).toBe("~/Development");
    expect(patch.textGenerationModelSelection?.model).toBe("gpt-5.4-mini");
    expect(patch.observability?.otlpTracesUrl).toBe("http://localhost:4318/v1/traces");
    expect(patch.providers?.codex?.binaryPath).toBe("/opt/homebrew/bin/codex");
    expect(patch.providers?.codex?.homePath).toBe("~/.codex");
    expect(patch.providerInstances?.[ProviderInstanceId.make("codex_personal")]?.driver).toBe(
      "codex",
    );
    expect(patch.providerInstances?.[ProviderInstanceId.make("codex_personal")]?.displayName).toBe(
      "Codex Personal",
    );
    expect(patch.providerInstances?.[ProviderInstanceId.make("codex_personal")]?.config).toEqual({
      homePath: "  ~/.codex-personal  ",
    });
  });

  it("trims encoded server settings values before validation", () => {
    const defaultSettings = decodeServerSettings({});
    const encoded = encodeServerSettings({
      ...defaultSettings,
      addProjectBaseDirectory: "  ~/Development  ",
      providers: {
        ...defaultSettings.providers,
        codex: {
          ...defaultSettings.providers.codex,
          binaryPath: "  /opt/homebrew/bin/codex  ",
        },
      },
    });

    expect(encoded.addProjectBaseDirectory).toBe("~/Development");
    expect(encoded.providers?.codex?.binaryPath).toBe("/opt/homebrew/bin/codex");
  });
});

describe("provider base URL settings", () => {
  it("defaults provider base URL settings to empty so environment/default resolution can win", () => {
    const decoded = decodeServerSettings({});
    expect(decoded.providers.claudeAgent.anthropicBaseUrl).toBe("");
    expect(decoded.providers.claudeAgent.anthropicBaseUrlPresets).toEqual([]);
    expect(decoded.providers.codex.openAIBaseUrl).toBe("");
    expect(decoded.providers.codex.openAIBaseUrlPresets).toEqual([]);
  });

  it("trims and normalizes duplicate trailing slashes", () => {
    const patch = decodeServerSettingsPatch({
      providers: {
        claudeAgent: {
          anthropicBaseUrl: "  https://anthropic-gateway.example.com//  ",
        },
        codex: {
          openAIBaseUrl: "  https://openai-gateway.example.com/v1//  ",
        },
      },
    });

    expect(patch.providers?.claudeAgent?.anthropicBaseUrl).toBe(
      "https://anthropic-gateway.example.com",
    );
    expect(patch.providers?.codex?.openAIBaseUrl).toBe("https://openai-gateway.example.com/v1");
  });

  it("accepts localhost http provider base URLs", () => {
    const patch = decodeServerSettingsPatch({
      providers: {
        claudeAgent: {
          anthropicBaseUrl: "http://localhost:8080",
        },
        codex: {
          openAIBaseUrl: "http://127.0.0.1:11434/v1",
        },
      },
    });

    expect(patch.providers?.claudeAgent?.anthropicBaseUrl).toBe("http://localhost:8080");
    expect(patch.providers?.codex?.openAIBaseUrl).toBe("http://127.0.0.1:11434/v1");
  });

  it("stores multiple provider base URL presets", () => {
    const patch = decodeServerSettingsPatch({
      providers: {
        claudeAgent: {
          anthropicBaseUrlPresets: [
            {
              name: "Official Anthropic",
              url: "  https://api.anthropic.com//  ",
            },
            {
              name: "Local Proxy",
              url: "http://localhost:8080",
            },
          ],
        },
        codex: {
          openAIBaseUrlPresets: [
            {
              name: "Gateway",
              url: "https://openai-gateway.example.com/v1//",
            },
          ],
        },
      },
    });

    expect(patch.providers?.claudeAgent?.anthropicBaseUrlPresets).toEqual([
      { name: "Official Anthropic", url: "https://api.anthropic.com" },
      { name: "Local Proxy", url: "http://localhost:8080" },
    ]);
    expect(patch.providers?.codex?.openAIBaseUrlPresets).toEqual([
      { name: "Gateway", url: "https://openai-gateway.example.com/v1" },
    ]);
  });

  it("rejects invalid and insecure remote provider base URLs", () => {
    expect(() =>
      decodeServerSettingsPatch({
        providers: { claudeAgent: { anthropicBaseUrl: "not a url" } },
      }),
    ).toThrow();
    expect(() =>
      decodeServerSettingsPatch({
        providers: { codex: { openAIBaseUrl: "http://gateway.example.com/v1" } },
      }),
    ).toThrow();
    expect(() =>
      decodeServerSettingsPatch({
        providers: {
          claudeAgent: {
            anthropicBaseUrlPresets: [{ name: "Bad", url: "http://gateway.example.com" }],
          },
        },
      }),
    ).toThrow();
  });
});
