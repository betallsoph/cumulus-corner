import { t, type Lang } from "../i18n";

export interface StepBarProps {
  lang: Lang;
  /** Digital packages show the Zalo step. */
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
    <div className="roomio-tabs pos-steps" role="tablist" aria-label={t(lang, "steps.package")}>
      {steps.map((step) => {
        const isActive =
          (step.id === "package" && active === "package") ||
          (step.id === "info" && active === "info") ||
          (step.id === "pay" && active === "payment");
        return (
          <span
            key={step.id}
            role="tab"
            aria-selected={isActive}
            className={`roomio-tab${isActive ? " roomio-tab-active" : ""}${isActive ? " pos-steps__active" : ""}`}
            style={{ fontSize: 20 }}
          >
            {t(lang, step.key)}
          </span>
        );
      })}
    </div>
  );
}