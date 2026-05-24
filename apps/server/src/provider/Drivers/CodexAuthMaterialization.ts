import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { writeFileStringAtomically } from "../../atomicWrite.ts";
import { readCodexApiKey } from "../CodexCliConfig.ts";
import type { CodexHomeLayout } from "./CodexHomeLayout.ts";

const MANAGED_AUTH_MARKER = ".t3code-managed-api-key-auth";
const CodexApiKeyAuthJson = Schema.Struct({
  auth_mode: Schema.Literal("apikey"),
  OPENAI_API_KEY: Schema.String,
});
const encodeCodexApiKeyAuthJson = Schema.encodeSync(Schema.fromJsonString(CodexApiKeyAuthJson));

export function shouldMaterializeCodexApiKeyAuth(
  layout: CodexHomeLayout,
  environment: NodeJS.ProcessEnv,
): boolean {
  return (
    layout.mode === "authOverlay" &&
    Boolean(layout.effectiveHomePath) &&
    !!readCodexApiKey(environment)
  );
}

export const materializeCodexApiKeyAuth = Effect.fn("materializeCodexApiKeyAuth")(function* (
  layout: CodexHomeLayout,
  environment: NodeJS.ProcessEnv,
) {
  if (layout.mode !== "authOverlay" || !layout.effectiveHomePath) return false;

  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const authPath = path.join(layout.effectiveHomePath, "auth.json");
  const markerPath = path.join(layout.effectiveHomePath, MANAGED_AUTH_MARKER);
  const apiKey = readCodexApiKey(environment);

  if (!apiKey) {
    const markerExists = yield* fileSystem.exists(markerPath);
    if (markerExists) {
      yield* fileSystem.remove(authPath).pipe(Effect.catch(() => Effect.void));
      yield* fileSystem.remove(markerPath).pipe(Effect.catch(() => Effect.void));
    }
    return false;
  }

  const authJson = `${encodeCodexApiKeyAuthJson({
    auth_mode: "apikey",
    OPENAI_API_KEY: apiKey,
  })}\n`;

  yield* writeFileStringAtomically({ filePath: authPath, contents: authJson });
  yield* fileSystem.chmod(authPath, 0o600).pipe(Effect.catch(() => Effect.void));
  yield* writeFileStringAtomically({
    filePath: markerPath,
    contents: "T3 Code manages auth.json for this provider when an API key is saved.\n",
  });

  return true;
});
