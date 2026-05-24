import type { ClaudeSettings, CodexSettings } from "@t3tools/contracts";
import { normalizeProviderBaseUrl } from "@t3tools/contracts/settings";

export const DEFAULT_ANTHROPIC_BASE_URL = "https://api.anthropic.com";
export const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";

function nonEmpty(value: string | null | undefined): string | undefined {
  const normalized = normalizeProviderBaseUrl(value ?? "");
  return normalized.length > 0 ? normalized : undefined;
}

export function resolveProviderBaseUrl(input: {
  readonly setting: string | null | undefined;
  readonly environment: NodeJS.ProcessEnv;
  readonly environmentKey: string;
  readonly defaultUrl: string;
}): string {
  return (
    nonEmpty(input.setting) ??
    nonEmpty(input.environment[input.environmentKey]) ??
    normalizeProviderBaseUrl(input.defaultUrl)
  );
}

export function getAnthropicBaseUrl(
  config: Partial<Pick<ClaudeSettings, "anthropicBaseUrl">>,
  environment: NodeJS.ProcessEnv = process.env,
): string {
  return resolveProviderBaseUrl({
    setting: config.anthropicBaseUrl,
    environment,
    environmentKey: "ANTHROPIC_BASE_URL",
    defaultUrl: DEFAULT_ANTHROPIC_BASE_URL,
  });
}

export function getOpenAIBaseUrl(
  config: Partial<Pick<CodexSettings, "openAIBaseUrl">>,
  environment: NodeJS.ProcessEnv = process.env,
): string {
  return resolveProviderBaseUrl({
    setting: config.openAIBaseUrl,
    environment,
    environmentKey: "OPENAI_BASE_URL",
    defaultUrl: DEFAULT_OPENAI_BASE_URL,
  });
}

export function createAnthropicProviderEnvironment(
  config: Partial<Pick<ClaudeSettings, "anthropicBaseUrl">>,
  environment: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  return {
    ...environment,
    ANTHROPIC_BASE_URL: getAnthropicBaseUrl(config, environment),
  };
}

export function createOpenAIProviderEnvironment(
  config: Partial<Pick<CodexSettings, "openAIBaseUrl">>,
  environment: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  return {
    ...environment,
    OPENAI_BASE_URL: getOpenAIBaseUrl(config, environment),
  };
}
