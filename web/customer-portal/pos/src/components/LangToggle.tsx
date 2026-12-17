import { t, type Lang } from "../i18n";

export interface LangToggleProps {
  lang: Lang;
  onToggle: () => void;
}

export function LangToggle({ lang, onToggle }: LangToggleProps) {
  return (
    <button type="button" className="roomio-display-link pos-btn--lang" onClick={onToggle}>
      {t(lang, "lang.switch")}
    </button>
  );
}