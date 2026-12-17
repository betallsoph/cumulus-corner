import type { Order, Package } from "../api/types";
import { money } from "../format";
import { t, type Lang } from "../i18n";
import { Button } from "../components/Button";
import { LangToggle } from "../components/LangToggle";
import { QrCode } from "../components/QrCode";
import { StepBar } from "../components/StepBar";
import { AutoReturn } from "../components/AutoReturn";
import { RoomioWindow } from "../components/RoomioWindow.tsx";
import { kioskScreenFooterStyle, kioskScreenStyle } from "../kioskLayout.ts";

export type PaymentPhase =
  | "creating"
  | "createFailed"
  | "4a"
  | "4b"
  | "4c"
  | "4c-drop"
  | "4d";

export interface PaymentScreenProps {
  lang: Lang;
  phase: PaymentPhase;
  order: Order | null;
  pkg: Package | null;
  qrCountdownText: string;
  qrExpiredReturnSecLeft: number | null;
  showMockQrLabel: boolean;
  showInfoStep: boolean;
  onRetryCreate: () => void;
  onPayCash: () => void;
  onRenew: () => void;
  onChangePackage: () => void;
  onToStart: () => void;
  onToggleLang: () => void;
}

export function PaymentScreen({
  lang,
  phase,
  order,
  pkg,
  qrCountdownText,
  qrExpiredReturnSecLeft,
  showMockQrLabel,
  showInfoStep,
  onRetryCreate,
  onPayCash,
  onRenew,
  onChangePackage,
  onToStart,
  onToggleLang,
}: PaymentScreenProps) {
  const statusId = "pay-status-line";

  return (
    <div className="pos-screen-body" style={kioskScreenStyle}>
      <header className="pos-top">
        <span className="pos-shop">{t(lang, "shopName")}</span>
        <LangToggle lang={lang} onToggle={onToggleLang} />
      </header>
      <StepBar lang={lang} showInfoStep={showInfoStep} active="payment" />
      <h1 className="pos-title">{t(lang, "pay.title")}</h1>

      <div className="pos-pay__status" id={statusId} aria-live="polite">
        {phase === "creating" ? t(lang, "pay.creating") : null}
        {phase === "createFailed" ? t(lang, "pay.createFailed") : null}
        {phase === "4a" ? t(lang, "pay.waiting") : null}
        {phase === "4b" ? t(lang, "pay.expiredTitle") : null}
        {phase === "4c" ? t(lang, "pay.bankOffTitle") : null}
        {phase === "4c-drop" ? t(lang, "pay.bankDropBody", { code: order?.code ?? "" }) : null}
        {phase === "4d" ? t(lang, "pay.hubLost") : null}
      </div>

      {phase === "createFailed" ? (
        <div className="pos-btn-row">
          <Button onClick={onRetryCreate}>{t(lang, "pay.retry")}</Button>
          <Button variant="secondary" onClick={onPayCash}>
            {t(lang, "pay.cash")}
          </Button>
        </div>
      ) : null}

      {phase === "4c" ? (
        <>
          <p className="pos-lead">{t(lang, "pay.bankOffBody")}</p>
          <Button block onClick={onPayCash}>
            {t(lang, "pay.cash")}
          </Button>
        </>
      ) : null}

      {phase === "4c-drop" ? (
        <Button block onClick={onPayCash}>
          {t(lang, "pay.cash")}
        </Button>
      ) : null}

      {(phase === "4a" || phase === "4d") && order?.bank ? (
        <MotionQrBlock
          lang={lang}
          order={order}
          pkg={pkg}
          qrCountdownText={qrCountdownText}
          showMockQrLabel={showMockQrLabel}
          onPayCash={onPayCash}
          onChangePackage={onChangePackage}
        />
      ) : null}

      {phase === "4b" ? (
        <div style={kioskScreenFooterStyle}>
          <p className="pos-lead">{t(lang, "pay.expiredBody")}</p>
          {qrExpiredReturnSecLeft != null ? (
            <AutoReturn lang={lang} secondsLeft={qrExpiredReturnSecLeft} />
          ) : null}
          <div className="pos-btn-row">
            <Button
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                onRenew();
              }}
            >
              {t(lang, "pay.renew")}
            </Button>
            <Button variant="secondary" onClick={onPayCash}>
              {t(lang, "pay.cash")}
            </Button>
            <Button variant="ghost" onClick={onToStart}>
              {t(lang, "pay.toStart")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MotionQrBlock({
  lang,
  order,
  pkg,
  qrCountdownText,
  showMockQrLabel,
  onPayCash,
  onChangePackage,
}: {
  lang: Lang;
  order: Order;
  pkg: Package | null;
  qrCountdownText: string;
  showMockQrLabel: boolean;
  onPayCash: () => void;
  onChangePackage: () => void;
}) {
  const bank = order.bank;
  if (!bank) return null;
  const pkgName = pkg?.name[lang] ?? order.packageId;

  return (
    <div className="pos-pay pos-pay--qr" style={{ flex: "1 1 auto", minHeight: 0, overflow: "hidden" }}>
      <div className="pos-pay__qr" style={{ flexShrink: 0 }}>
        <RoomioWindow>
          <QrCode lang={lang} payload={bank.qrPayload} showMockLabel={showMockQrLabel} />
        </RoomioWindow>
      </div>
      <div className="pos-pay__side" style={{ minHeight: 0, overflow: "hidden" }}>
        <p className="pos-lead">
          {t(lang, "pay.summary", {
            package: pkgName,
            people: String(order.people),
          })}
        </p>
        <p className="pos-muted">{t(lang, "pay.amount")}</p>
        <p className="pos-pay__amount tabular">{money(order.amountVnd, lang)}</p>
        <p className="pos-muted">{t(lang, "pay.note")}</p>
        <p className="tabular">{bank.transferNote}</p>
        <p className="pos-lead">{t(lang, "pay.howTo")}</p>
        <p className="tabular">
          {t(lang, "pay.timeLeft", { t: qrCountdownText })}
        </p>
        <div className="pos-btn-row" style={kioskScreenFooterStyle}>
          <Button variant="secondary" onClick={onPayCash}>
            {t(lang, "pay.cash")}
          </Button>
          <Button variant="ghost" onClick={onChangePackage}>
            {t(lang, "pay.changePackage")}
          </Button>
        </div>
      </div>
    </div>
  );
}