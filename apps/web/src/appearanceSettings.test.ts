import { describe, expect, it } from "vitest";

import { appearanceCssVariables, clampAppearanceAdjustment } from "./appearanceSettings";

describe("appearance settings", () => {
  it("clamps appearance adjustments to the supported range", () => {
    expect(clampAppearanceAdjustment(-10)).toBe(0);
    expect(clampAppearanceAdjustment(42.4)).toBe(42);
    expect(clampAppearanceAdjustment(120)).toBe(100);
    expect(clampAppearanceAdjustment(Number.NaN)).toBe(0);
  });

  it("maps text brightness and contrast to global CSS variables", () => {
    expect(
      appearanceCssVariables({
        appearanceTextBrightness: 25,
        appearanceContrast: 50,
      }),
    ).toMatchObject({
      "--appearance-text-boost": "25%",
      "--appearance-border-alpha-light": "15%",
      "--appearance-border-alpha-dark": "14%",
      "--appearance-input-alpha-light": "18%",
      "--appearance-input-alpha-dark": "17%",
    });
  });
});
