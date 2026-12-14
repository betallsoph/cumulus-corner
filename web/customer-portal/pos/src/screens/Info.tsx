import { useEffect, useState } from "react";
import { phoneTyping } from "../format";
import { isValidVnMobile } from "../phone";
import { t, type Lang } from "../i18n";
import { Button } from "../components/Button";
import { Keypad } from "../components/Keypad";
import { LangToggle } from "../components/LangToggle";
import { StepBar } from "../components/StepBar";
import { kioskScreenFooterStyle, kioskScreenStyle } from "../kioskLayout.ts";

export interface InfoScreenProps {
  lang: Lang;
  phoneDigits: string;
  consent: boolean;
  showInvalid: boolean;
  onDigit: (digit: string) => void;
  onDelete: () => void;
  onClear: () => void;
  onToggleConsent: () => void;
  onNext: () => void;
  onSkip: () => void;
  onBack: () => void;
  onToggleLang: () => void;
}

export function InfoScreen({
  lang,
  phoneDigits,
  consent,
  showInvalid,
  onDigit,
  onDelete,
  onClear,
  onToggleConsent,
  onNext,
  onSkip,
  onBack,
  onToggleLang,
}: InfoScreenProps) {
  const display = phoneDigits ? phoneTyping(phoneDigits) : "\u00a0";
  const valid = isValidVnMobile(phoneDigits);
  const canNext = valid && consent;

  const [landscape, setLandscape] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(orientation: landscape)").matches
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia("(orientation: landscape)");
    const onChange = () => setLandscape(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const mainRowStyle = landscape
    ? ({
        display: "flex",
        flex: "1 1 auto",
        minHeight: 0,
        gap: 16,
        alignItems: "stretch",
      } as const)
    : undefined;

  const columnStyle = landscape
    ? ({ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column" } as const)
    : undefined;

  return (
    <div className="pos-screen-body" style={kioskScreenStyle}>
      <header className="pos-top" style={{ flexShrink: 0, marginBottom: 4 }}>
        <span className="pos-shop">{t(lang, "shopName")}</span>
        <LangToggle lang={lang} onToggle={onToggleLang} />
      </header>
      <StepBar lang={lang} showInfoStep active="info" />
      <h1 className="pos-title" style={{ marginBottom: 6, flexShrink: 0 }}>
        {t(lang, "info.title")}
      </h1>
      <p className="pos-lead" style={{ marginBottom: 8, flexShrink: 0 }}>
        {t(lang, "info.body")}
      </p>

      <div style={mainRowStyle}>
        <div style={columnStyle}>
          <div className="pos-phone-box tabular" aria-live="polite" style={{ margin: "0 0 8px" }}>
            {display}
          </div>
          {showInvalid && phoneDigits.length > 0 && !valid ? (
            <p className="pos-hint" role="alert">
              {t(lang, "info.invalid")}
            </p>
          ) : null}

          <label
            className="pos-consent flex cursor-pointer items-center gap-2 rounded-lg border-2 border-black bg-white px-3 py-2 text-sm font-bold shadow-secondary"
            style={{ margin: landscape ? "8px 0 0" : "8px 0 12px" }}
          >
            <input
              type="checkbox"
              checked={consent}
              onChange={onToggleConsent}
              className="h-4.5 w-4.5 shrink-0 origin-center scale-[1.56] cursor-pointer rounded border-2 border-black text-black focus:ring-blue-300"
            />
            <span>{t(lang, "info.consent")}</span>
          </label>
        </div>

        <div style={landscape ? { flex: "0 0 auto", alignSelf: "center" } : undefined}>
          <Keypad lang={lang} onDigit={onDigit} onDelete={onDelete} onClear={onClear} />
        </div>
      </div>

      <div style={kioskScreenFooterStyle}>
        <div className="pos-btn-row" style={{ marginTop: 8 }}>
          <Button variant="ghost" onClick={onBack}>
            {t(lang, "common.back")}
          </Button>
          <Button onClick={onNext} disabled={!canNext}>
            {t(lang, "common.next")}
          </Button>
        </div>

        <Button block variant="secondary" onClick={onSkip}>
          {t(lang, "info.skip")}
        </Button>
        <p className="pos-skip-note">{t(lang, "info.skipNote")}</p>
      </div>
    </div>
  );
}