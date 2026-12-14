import type { Order } from "../api/types";
import { money } from "../format";
import { t, type Lang } from "../i18n";
import { Button } from "../components/Button";
import { AutoReturn } from "../components/AutoReturn";
import { kioskScreenFooterStyle, kioskScreenStyle } from "../kioskLayout.ts";

export interface CashScreenProps {
  lang: Lang;
  order: Order;
  cashReturnSecLeft: number;
  onDone: () => void;
}

export function CashScreen({ lang, order, cashReturnSecLeft, onDone }: CashScreenProps) {
  return (
    <div className="pos-screen-body" style={kioskScreenStyle}>
      <h1 className="pos-title">{t(lang, "cash.title")}</h1>
      <p className="pos-muted">{t(lang, "common.codeLabel")}</p>
      <p className="pos-code tabular">{order.code}</p>
      <p className="pos-pay__amount tabular">{money(order.amountVnd, lang)}</p>
      <p className="pos-counter-msg">
        {t(lang, "cash.body", { amount: money(order.amountVnd, lang) })}
      </p>
      <div style={kioskScreenFooterStyle}>
        <Button block onClick={onDone}>
          {t(lang, "common.done")}
        </Button>
        <AutoReturn lang={lang} secondsLeft={cashReturnSecLeft} />
      </div>
    </div>
  );
}