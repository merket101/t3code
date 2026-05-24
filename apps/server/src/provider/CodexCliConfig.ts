import type { CodexSettings } from "@t3tools/contracts";

import { DEFAULT_OPENAI_BASE_URL, getOpenAIBaseUrl } from "./ProviderBaseUrl.ts";

export const CODEX_API_KEY_ENV_VAR = "CODEX_API_KEY";
export const OPENAI_API_KEY_ENV_VAR = "OPENAI_API_KEY";
export const T3_OPENAI_COMPATIBLE_MODEL_PROVIDER = "t3_openai_compatible";

export function readCodexApiKey(environment: NodeJS.ProcessEnv): string | undefined {
  const apiKey = environment[CODEX_API_KEY_ENV_VAR] ?? environment[OPENAI_API_KEY_ENV_VAR];
  const trimmed = apiKey?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

function tomlString(value: string): string {
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

export function buildCodexCliConfigOverrides(
  config: Partial<Pick<CodexSettings, "openAIBaseUrl">>,
  environment: NodeJS.ProcessEnv = process.env,
  options: { readonly forceApiAuth?: boolean } = {},
): ReadonlyArray<string> {
  const overrides: string[] = [];
  const openAIBaseUrl = getOpenAIBaseUrl(config, environment);

  if (openAIBaseUrl !== DEFAULT_OPENAI_BASE_URL) {
    overrides.push(`model_provider=${tomlString(T3_OPENAI_COMPATIBLE_MODEL_PROVIDER)}`);
    overrides.push(
      `model_providers.${T3_OPENAI_COMPATIBLE_MODEL_PROVIDER}={ name = "T3 OpenAI-Compatible", base_url = ${tomlString(
        openAIBaseUrl,
      )}, env_key = ${tomlString(OPENAI_API_KEY_ENV_VAR)}, wire_api = "responses" }`,
    );
  }

  if (options.forceApiAuth) {
    overrides.push(`forced_login_method="api"`);
    overrides.push(`cli_auth_credentials_store="file"`);
  }

  return overrides;
}

export function codexCliConfigArgs(configOverrides: ReadonlyArray<string>): ReadonlyArray<string> {
  return configOverrides.flatMap((override) => ["--config", override]);
}
