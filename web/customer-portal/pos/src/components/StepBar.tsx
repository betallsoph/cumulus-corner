import { t, type Lang } from "../i18n";

export interface StepBarProps {
  lang: Lang;
  /** Gói có bản số thì hiện bước Zalo. */
  showInfoStep: boolean;
  active: "package" | "info" | "payment";
}

export function StepBar({ lang, showInfoStep, active }: StepBarProps) {
  const steps: { id: "package" | "info" | "pay"; key: "steps.package" | "steps.info" | "steps.pay" }[] =
    [
      { id: "package", key: "steps.package" },
      ...(showInfoStep ? [{ id: "info" as const, key: "steps.info" as const }] : []),
      { id: "pay", key: "steps.pay" },
    ];

  return (
    <ol className="pos-steps" aria-label={t(lang, "steps.package")}>
      {steps.map((step) => {
        const isActive =
          (step.id === "package" && active === "package") ||
          (step.id === "info" && active === "info") ||
          (step.id === "pay" && active === "payment");
        return (
          <li key={step.id} className={isActive ? "pos-steps__active" : undefined}>
            {t(lang, step.key)}
          </li>
        );
      })}
    </ol>
  );
}