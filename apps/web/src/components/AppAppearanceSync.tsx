import { useEffect } from "react";

import { applyAppearanceSettings } from "../appearanceSettings";
import { useSettings } from "../hooks/useSettings";
import { syncBrowserChromeTheme } from "../hooks/useTheme";

export function AppAppearanceSync() {
  const appearanceTextBrightness = useSettings((settings) => settings.appearanceTextBrightness);
  const appearanceContrast = useSettings((settings) => settings.appearanceContrast);

  useEffect(() => {
    applyAppearanceSettings({ appearanceTextBrightness, appearanceContrast });
    syncBrowserChromeTheme();
  }, [appearanceContrast, appearanceTextBrightness]);

  return null;
}
