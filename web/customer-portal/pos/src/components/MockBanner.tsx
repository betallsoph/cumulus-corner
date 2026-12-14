import { t, type Lang } from "../i18n";

export interface MockBannerProps {
  lang: Lang;
  scenarioName: string;
}

export function MockBanner({ lang, scenarioName }: MockBannerProps) {
  return (
    <p className="pos-mock-banner" role="status">
      {t(lang, "mock.banner", { name: scenarioName })}
    </p>
  );
}