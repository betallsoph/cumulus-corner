import { t, type Lang } from "../i18n";
import { mockBannerStyle } from "../kioskLayout.ts";

export interface MockBannerProps {
  lang: Lang;
  scenarioName: string;
}

export function MockBanner({ lang, scenarioName }: MockBannerProps) {
  return (
    <p className="pos-mock-banner" style={mockBannerStyle} role="status">
      {t(lang, "mock.banner", { name: scenarioName })}
    </p>
  );
}