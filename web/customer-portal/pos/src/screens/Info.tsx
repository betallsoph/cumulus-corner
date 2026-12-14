import { phoneTyping } from "../format";
import { isValidVnMobile } from "../phone";
import { t, type Lang } from "../i18n";
import { Button } from "../components/Button";
import { Keypad } from "../components/Keypad";
import { LangToggle } from "../components/LangToggle";
import { StepBar } from "../components/StepBar";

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

  return (
    <div className="pos-screen-body">
      <header className="pos-top">
        <span className="pos-shop">{t(lang, "shopName")}</span>
        <LangToggle lang={lang} onToggle={onToggleLang} />
      </header>
      <StepBar lang={lang} showInfoStep active="info" />
      <h1 className="pos-title">{t(lang, "info.title")}</h1>
      <p className="pos-lead">{t(lang, "info.body")}</p>

      <div className="pos-phone-box tabular" aria-live="polite">
        {display}
      </div>
      {showInvalid && phoneDigits.length > 0 && !valid ? (
        <p className="pos-hint" role="alert">
          {t(lang, "info.invalid")}
        </p>
      ) : null}

      <Keypad lang={lang} onDigit={onDigit} onDelete={onDelete} onClear={onClear} />

      <button
        type="button"
        className="pos-consent"
        role="checkbox"
        aria-checked={consent}
        onClick={onToggleConsent}
      >
        <span className="pos-consent__box" aria-hidden="true" />
        <span>{t(lang, "info.consent")}</span>
      </button>

      <div className="pos-btn-row">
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
  );
}