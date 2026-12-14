import type { Order } from "../api/types";
import { clockTime, phoneMasked, pinGrouped } from "../format";
import { t, type Lang } from "../i18n";
import { Button } from "../components/Button";
import { AutoReturn } from "../components/AutoReturn";
import { RoomioWindow } from "../components/RoomioWindow.tsx";
import { kioskScreenFooterStyle, kioskScreenStyle } from "../kioskLayout.ts";

export interface DoneScreenProps {
  lang: Lang;
  order: Order;
  doneReturnSecLeft: number;
  onDone: () => void;
}

const windowTightStyle = { padding: "12px 14px", textAlign: "center" as const };

/** Roomio showcase: whitespace-nowrap on display values; size only POS delta vs .pos-display. */
const doneValueStyle = {
  margin: 0,
  whiteSpace: "nowrap" as const,
  fontSize: "clamp(36px, 7.8vw, 72px)",
  fontWeight: 700,
  lineHeight: 1.05,
  letterSpacing: "0.02em",
};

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
    <div className="pos-screen-body" style={kioskScreenStyle}>
      <h1 className="pos-title" style={{ marginBottom: 10, flexShrink: 0 }}>
        {t(lang, "done.title")}
      </h1>

      <div
        className="pos-done-blocks"
        style={{
          display: "grid",
          gap: 12,
          margin: "8px 0 12px",
          flexShrink: 0,
          gridTemplateColumns: "1fr 1fr",
        }}
      >
        <RoomioWindow className="pos-done-block">
          <div style={windowTightStyle}>
            <p className="pos-done-block__label">{t(lang, "done.queueLabel")}</p>
            <p className="pos-display tabular" style={doneValueStyle}>
              {ticket.queueNumber}
            </p>
          </div>
        </RoomioWindow>
        <RoomioWindow className="pos-done-block">
          <div style={windowTightStyle}>
            <p className="pos-done-block__label">{t(lang, "done.pinLabel")}</p>
            <p className="pos-display tabular" style={doneValueStyle}>
              {pinDisplay}
            </p>
          </div>
        </RoomioWindow>
      </div>

      <div style={{ flex: "1 1 auto", minHeight: 0, overflow: "hidden" }}>
        <p style={{ margin: "0 0 6px" }}>{t(lang, "done.queueHint", { q: ticket.queueNumber })}</p>
        <p style={{ margin: "0 0 6px" }}>{t(lang, "done.pinHint", { time: expireTime })}</p>
        <p className="pos-muted" style={{ margin: "0 0 6px" }}>
          {t(lang, "done.photoHint")}
        </p>
        {zaloLine ? <p style={{ margin: 0 }}>{zaloLine}</p> : null}
      </div>

      <div style={kioskScreenFooterStyle}>
        <Button block onClick={onDone}>
          {t(lang, "common.done")}
        </Button>
        <AutoReturn lang={lang} secondsLeft={doneReturnSecLeft} />
      </div>
    </div>
  );
}