import { t, type Lang } from "../i18n";

export interface AutoReturnProps {
  lang: Lang;
  secondsLeft: number;
}

export function AutoReturn({ lang, secondsLeft }: AutoReturnProps) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  return <p className="pos-auto-return">{t(lang, "common.autoReturn", { s: String(s) })}</p>;
}