import { describe, expect, it } from "vitest";
import { ProviderDriverKind } from "@t3tools/contracts";

import { DRIVER_OPTION_BY_VALUE } from "./providerDriverMeta";
import {
  deriveProviderSettingsFields,
  nextProviderConfigWithBaseUrlPreset,
  nextProviderConfigWithFieldValue,
  nextProviderConfigWithoutBaseUrlPreset,
  readProviderConfigBaseUrlPresets,
  readProviderConfigBoolean,
  readProviderConfigString,
} from "./ProviderSettingsForm";

describe("ProviderSettingsForm helpers", () => {
  it("derives visible provider config fields from the client definition schema", () => {
    const codex = DRIVER_OPTION_BY_VALUE[ProviderDriverKind.make("codex")];

    expect(codex).toBeDefined();
    expect(deriveProviderSettingsFields(codex!).map((field) => field.key)).toEqual([
      "binaryPath",
      "homePath",
      "shadowHomePath",
      "openAIBaseUrl",
    ]);
  });

  it("sources labels and descriptions from schema annotations", () => {
    const opencode = DRIVER_OPTION_BY_VALUE[ProviderDriverKind.make("opencode")];
    expect(opencode).toBeDefined();

    const serverPassword = deriveProviderSettingsFields(opencode!).find(
      (field) => field.key === "serverPassword",
    );

    expect(serverPassword).toMatchObject({
      label: "Server password",
      description: "Stored in plain text on disk.",
      control: "password",
    });
  });

  it("marks base URL fields as preset-enabled controls", () => {
    const claude = DRIVER_OPTION_BY_VALUE[ProviderDriverKind.make("claudeAgent")];
    expect(claude).toBeDefined();

    const baseUrl = deriveProviderSettingsFields(claude!).find(
      (field) => field.key === "anthropicBaseUrl",
    );

    expect(baseUrl).toMatchObject({
      control: "base-url-presets",
      presetsKey: "anthropicBaseUrlPresets",
    });
  });

  it("preserves unknown config keys while omitting empty configurable fields", () => {
    const opencode = DRIVER_OPTION_BY_VALUE[ProviderDriverKind.make("opencode")];
    expect(opencode).toBeDefined();

    const serverUrl = deriveProviderSettingsFields(opencode!).find(
      (field) => field.key === "serverUrl",
    );
    expect(serverUrl).toBeDefined();

    const next = nextProviderConfigWithFieldValue(
      { forkOwned: 1, serverUrl: "http://127.0.0.1:4096" },
      serverUrl!,
      "",
    );

    expect(next).toEqual({ forkOwned: 1 });
  });

  it("reads non-string config values as blank strings", () => {
    expect(readProviderConfigString({ binaryPath: 123 }, "binaryPath")).toBe("");
  });

  it("reads saved base URL presets from config", () => {
    expect(
      readProviderConfigBaseUrlPresets(
        {
          anthropicBaseUrlPresets: [
            { name: "Official", url: "https://api.anthropic.com" },
            { name: 123, url: "https://ignored.example.com" },
          ],
        },
        "anthropicBaseUrlPresets",
      ),
    ).toEqual([{ name: "Official", url: "https://api.anthropic.com" }]);
  });

  it("saves base URL presets and switches the active URL", () => {
    const next = nextProviderConfigWithBaseUrlPreset(
      { forkOwned: 1 },
      {
        key: "anthropicBaseUrl",
        control: "base-url-presets",
        label: "Anthropic Base URL",
        clearWhenEmpty: "omit",
        presetsKey: "anthropicBaseUrlPresets",
      },
      { name: "Gateway", url: "https://gateway.example.com" },
    );

    expect(next).toEqual({
      forkOwned: 1,
      anthropicBaseUrl: "https://gateway.example.com",
      anthropicBaseUrlPresets: [{ name: "Gateway", url: "https://gateway.example.com" }],
    });
  });

  it("removes saved base URL presets without clearing the active URL", () => {
    const next = nextProviderConfigWithoutBaseUrlPreset(
      {
        anthropicBaseUrl: "https://gateway.example.com",
        anthropicBaseUrlPresets: [
          { name: "Official", url: "https://api.anthropic.com" },
          { name: "Gateway", url: "https://gateway.example.com" },
        ],
      },
      {
        key: "anthropicBaseUrl",
        control: "base-url-presets",
        label: "Anthropic Base URL",
        clearWhenEmpty: "omit",
        presetsKey: "anthropicBaseUrlPresets",
      },
      0,
    );

    expect(next).toEqual({
      anthropicBaseUrl: "https://gateway.example.com",
      anthropicBaseUrlPresets: [{ name: "Gateway", url: "https://gateway.example.com" }],
    });
  });

  it("omits false boolean fields when clearWhenEmpty is omit", () => {
    const next = nextProviderConfigWithFieldValue(
      { forkOwned: 1, experimental: true },
      {
        key: "experimental",
        control: "switch",
        label: "Experimental",
        clearWhenEmpty: "omit",
        defaultBooleanValue: false,
      },
      false,
    );

    expect(next).toEqual({ forkOwned: 1 });
  });

  it("omits true boolean fields when true is the default", () => {
    const next = nextProviderConfigWithFieldValue(
      { forkOwned: 1, experimental: false },
      {
        key: "experimental",
        control: "switch",
        label: "Experimental",
        clearWhenEmpty: "omit",
        defaultBooleanValue: true,
      },
      true,
    );

    expect(next).toEqual({ forkOwned: 1 });
  });

  it("stores false boolean fields when true is the default", () => {
    const next = nextProviderConfigWithFieldValue(
      undefined,
      {
        key: "experimental",
        control: "switch",
        label: "Experimental",
        clearWhenEmpty: "omit",
        defaultBooleanValue: true,
      },
      false,
    );

    expect(next).toEqual({ experimental: false });
  });

  it("preserves false boolean fields when clearWhenEmpty is persist", () => {
    const next = nextProviderConfigWithFieldValue(
      undefined,
      {
        key: "experimental",
        control: "switch",
        label: "Experimental",
        clearWhenEmpty: "persist",
      },
      false,
    );

    expect(next).toEqual({ experimental: false });
  });

  it("reads non-boolean config values as false booleans", () => {
    expect(readProviderConfigBoolean({ experimental: "true" }, "experimental")).toBe(false);
  });

  it("reads missing boolean config values from the supplied default", () => {
    expect(readProviderConfigBoolean({}, "experimental", true)).toBe(true);
  });
});
