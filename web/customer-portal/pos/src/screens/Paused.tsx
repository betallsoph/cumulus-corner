import { t, type Lang } from "../i18n";
import { kioskScreenStyle } from "../kioskLayout.ts";

export type PausedReason = "hub" | "unauthorized";

export interface PausedScreenProps {
  lang: Lang;
  reason: PausedReason;
  orderCode: string | null;
}

export function PausedScreen({ lang, reason, orderCode }: PausedScreenProps) {
  return (
    <div className="pos-screen-body" style={kioskScreenStyle}>
      <h1 className="pos-title">{t(lang, "paused.title")}</h1>
      <p className="pos-counter-msg">{t(lang, "paused.body")}</p>
      {reason === "unauthorized" ? (
        <p className="pos-counter-msg">{t(lang, "paused.unauthorized")}</p>
      ) : null}
      {orderCode ? (
        <p className="pos-counter-msg">{t(lang, "paused.order", { code: orderCode })}</p>
      ) : null}
    </div>
  );
}