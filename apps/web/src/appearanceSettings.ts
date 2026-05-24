import {
  MAX_APPEARANCE_ADJUSTMENT,
  MIN_APPEARANCE_ADJUSTMENT,
  type AppearanceAdjustment,
} from "@t3tools/contracts/settings";

export interface AppearanceSettingsInput {
  readonly appearanceTextBrightness: number;
  readonly appearanceContrast: number;
}

export function clampAppearanceAdjustment(value: number): AppearanceAdjustment {
  if (!Number.isFinite(value)) return MIN_APPEARANCE_ADJUSTMENT;
  return Math.min(
    MAX_APPEARANCE_ADJUSTMENT,
    Math.max(MIN_APPEARANCE_ADJUSTMENT, Math.round(value)),
  ) as AppearanceAdjustment;
}

export function appearanceCssVariables(input: AppearanceSettingsInput): Record<string, string> {
  const textBrightness = clampAppearanceAdjustment(input.appearanceTextBrightness);
  const contrast = clampAppearanceAdjustment(input.appearanceContrast);

  return {
    "--appearance-text-boost": `${textBrightness}%`,
    "--appearance-border-alpha-light": `${8 + contrast * 0.14}%`,
    "--appearance-border-alpha-dark": `${6 + contrast * 0.16}%`,
    "--appearance-input-alpha-light": `${10 + contrast * 0.16}%`,
    "--appearance-input-alpha-dark": `${8 + contrast * 0.18}%`,
    "--appearance-muted-alpha-light": `${4 + contrast * 0.08}%`,
    "--appearance-muted-alpha-dark": `${4 + contrast * 0.1}%`,
    "--appearance-dark-background-mix": `${95 + contrast * 0.05}%`,
    "--appearance-dark-surface-white-mix": `${2 + contrast * 0.05}%`,
  };
}

export function applyAppearanceSettings(
  input: AppearanceSettingsInput,
  element: HTMLElement = document.documentElement,
): void {
  const variables = appearanceCssVariables(input);
  for (const [name, value] of Object.entries(variables)) {
    element.style.setProperty(name, value);
  }
}
