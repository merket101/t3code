import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { CodexSettings } from "@t3tools/contracts";

import { materializeCodexShadowHome, resolveCodexHomeLayout } from "./CodexHomeLayout.ts";
import {
  materializeCodexApiKeyAuth,
  shouldMaterializeCodexApiKeyAuth,
} from "./CodexAuthMaterialization.ts";

const decodeCodexSettings = Schema.decodeSync(CodexSettings);
const decodeCodexApiKeyAuthJson = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      auth_mode: Schema.Literal("apikey"),
      OPENAI_API_KEY: Schema.String,
    }),
  ),
);

const makeTempDir = Effect.fn("CodexAuthMaterialization.test.makeTempDir")(function* (
  prefix: string,
) {
  const fileSystem = yield* FileSystem.FileSystem;
  return yield* fileSystem.makeTempDirectoryScoped({ prefix });
});

it.layer(NodeServices.layer)("CodexAuthMaterialization", (it) => {
  describe("materializeCodexApiKeyAuth", () => {
    it.effect("writes API-key auth into a shadow Codex home", () =>
      Effect.gen(function* () {
        const fileSystem = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const sharedHome = yield* makeTempDir("t3code-codex-shared-");
        const shadowRoot = yield* makeTempDir("t3code-codex-shadow-root-");
        const shadowHome = path.join(shadowRoot, "shadow");
        const layout = yield* resolveCodexHomeLayout(
          decodeCodexSettings({ homePath: sharedHome, shadowHomePath: shadowHome }),
        );

        yield* materializeCodexShadowHome(layout);
        expect(shouldMaterializeCodexApiKeyAuth(layout, { OPENAI_API_KEY: "sk-test-key" })).toBe(
          true,
        );
        const wroteAuth = yield* materializeCodexApiKeyAuth(layout, {
          OPENAI_API_KEY: "sk-test-key",
        });

        const authContents = yield* fileSystem.readFileString(path.join(shadowHome, "auth.json"));
        const authJson = decodeCodexApiKeyAuthJson(authContents);
        const markerExists = yield* fileSystem.exists(
          path.join(shadowHome, ".t3code-managed-api-key-auth"),
        );

        expect(wroteAuth).toBe(true);
        expect(authJson).toEqual({
          auth_mode: "apikey",
          OPENAI_API_KEY: "sk-test-key",
        });
        expect(markerExists).toBe(true);
      }).pipe(Effect.scoped),
    );

    it.effect("removes T3-managed auth when the API key is removed", () =>
      Effect.gen(function* () {
        const fileSystem = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const sharedHome = yield* makeTempDir("t3code-codex-shared-");
        const shadowRoot = yield* makeTempDir("t3code-codex-shadow-root-");
        const shadowHome = path.join(shadowRoot, "shadow");
        const layout = yield* resolveCodexHomeLayout(
          decodeCodexSettings({ homePath: sharedHome, shadowHomePath: shadowHome }),
        );

        yield* materializeCodexShadowHome(layout);
        yield* materializeCodexApiKeyAuth(layout, { OPENAI_API_KEY: "sk-test-key" });
        const removedAuth = yield* materializeCodexApiKeyAuth(layout, {});

        const authExists = yield* fileSystem.exists(path.join(shadowHome, "auth.json"));
        const markerExists = yield* fileSystem.exists(
          path.join(shadowHome, ".t3code-managed-api-key-auth"),
        );

        expect(removedAuth).toBe(false);
        expect(authExists).toBe(false);
        expect(markerExists).toBe(false);
      }).pipe(Effect.scoped),
    );
  });
});
