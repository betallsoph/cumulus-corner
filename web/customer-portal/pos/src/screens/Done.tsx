import type { Order } from "../api/types";
import { clockTime, money, phoneMasked, pinGrouped } from "../format";
import { t, type Lang } from "../i18n";
import { Button } from "../components/Button";
import { AutoReturn } from "../components/AutoReturn";

export interface DoneScreenProps {
  lang: Lang;
  order: Order;
  doneReturnSecLeft: number;
  onDone: () => void;
}

export function DoneScreen({ lang, order, doneReturnSecLeft, onDone }: DoneScreenProps) {
  const ticket = order.ticket;
  if (!ticket) return null;

  const pinDisplay = pinGrouped(ticket.pin);
  const expireTime = clockTime(ticket.expiresAt, lang);
  const zaloLine =
    order.zaloPhone != null
      ? t(lang, "done.zalo", { phone: phoneMasked(order.zaloPhone) })
      : null;

  return (
    <div className="pos-screen-body">
      <h1 className="pos-title">{t(lang, "done.title")}</h1>

      <div className="pos-done-blocks">
        <div className="pos-done-block">
          <p className="pos-done-block__label">{t(lang, "done.queueLabel")}</p>
          <p className="pos-display tabular">{ticket.queueNumber}</p>
        </div>
        <div className="pos-done-block">
          <p className="pos-done-block__label">{t(lang, "done.pinLabel")}</p>
          <p className="pos-display tabular">{pinDisplay}</p>
        </div>
      </div>

      <p>{t(lang, "done.queueHint", { q: ticket.queueNumber })}</p>
      <p>{t(lang, "done.pinHint", { time: expireTime })}</p>
      <p className="pos-muted">{t(lang, "done.photoHint")}</p>
      {zaloLine ? <p>{zaloLine}</p> : null}

      <Button block onClick={onDone}>
        {t(lang, "common.done")}
      </Button>
      <AutoReturn lang={lang} secondsLeft={doneReturnSecLeft} />
    </div>
  );
}