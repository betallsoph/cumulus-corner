import { Button } from "./Button";
import { t, type Lang } from "../i18n";
export interface IdleWarningProps {
  lang: Lang;
  warnSecondsLeft: number;
  onStay: () => void;
}

export function IdleWarning({ lang, warnSecondsLeft, onStay }: IdleWarningProps) {
  return (
    <div className="pos-overlay" role="dialog" aria-modal="true" aria-labelledby="idle-warn-title">
      <div className="pos-overlay__card">
        <h2 id="idle-warn-title" className="pos-title">
          {t(lang, "idleWarn.title")}
        </h2>
        <p className="pos-lead">
          {t(lang, "idleWarn.body", { s: String(Math.max(0, Math.ceil(warnSecondsLeft))) })}
        </p>
        <Button block onClick={onStay}>
          {t(lang, "idleWarn.stay")}
        </Button>
      </div>
    </div>
  );
}