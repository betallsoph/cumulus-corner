import type { Order } from "../api/types";
import { t, type Lang } from "../i18n";
import { Button } from "../components/Button";
import { AutoReturn } from "../components/AutoReturn";
import { kioskScreenFooterStyle, kioskScreenStyle } from "../kioskLayout.ts";

export type CounterReason = "wrong_amount" | "paid_late" | "cancelled";

export interface CounterScreenProps {
  lang: Lang;
  order: Order;
  reason: CounterReason;
  counterReturnSecLeft: number;
  onDone: () => void;
}

function reasonMessage(lang: Lang, reason: CounterReason): string {
  switch (reason) {
    case "wrong_amount":
      return t(lang, "counter.wrongAmount");
    case "paid_late":
      return t(lang, "counter.late");
    case "cancelled":
      return t(lang, "counter.cancelled");
  }
}

export function CounterScreen({
  lang,
  order,
  reason,
  counterReturnSecLeft,
  onDone,
}: CounterScreenProps) {
  return (
    <div className="pos-screen-body" style={kioskScreenStyle}>
      <h1 className="pos-title">{t(lang, "counter.title")}</h1>
      <p className="pos-counter-msg">{reasonMessage(lang, reason)}</p>
      <p className="pos-muted">{t(lang, "common.codeLabel")}</p>
      <p className="pos-code tabular">{order.code}</p>
      <div style={kioskScreenFooterStyle}>
        <Button block onClick={onDone}>
          {t(lang, "common.done")}
        </Button>
        <AutoReturn lang={lang} secondsLeft={counterReturnSecLeft} />
      </div>
    </div>
  );
}