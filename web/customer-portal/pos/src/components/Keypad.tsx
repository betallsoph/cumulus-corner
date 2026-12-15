import { t, type Lang } from "../i18n";

export interface KeypadProps {
  lang: Lang;
  onDigit: (digit: string) => void;
  onDelete: () => void;
  onClear: () => void;
}

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

const keypadClearStyle = {
  boxSizing: "border-box" as const,
  width: "100%",
  minWidth: 0,
  whiteSpace: "nowrap" as const,
  paddingInline: 6,
};

export function Keypad({ lang, onDigit, onDelete, onClear }: KeypadProps) {
  return (
    <div className="pos-keypad" role="group" aria-label={t(lang, "info.title")}>
      {DIGITS.map((d) => (
        <button
          key={d}
          type="button"
          className="pos-keypad__key roomio-button-white pos-btn tabular"
          onClick={() => onDigit(d)}
        >
          {d}
        </button>
      ))}
      <button
        type="button"
        className="pos-keypad__key roomio-button-white pos-btn"
        style={keypadClearStyle}
        onClick={onClear}
      >
        {t(lang, "keypad.clear")}
      </button>
      <button
        type="button"
        className="pos-keypad__key roomio-button-white pos-btn tabular"
        onClick={() => onDigit("0")}
      >
        0
      </button>
      <button type="button" className="pos-keypad__key roomio-button-white pos-btn" onClick={onDelete}>
        {t(lang, "keypad.delete")}
      </button>
    </div>
  );
}