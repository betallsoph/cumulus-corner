import { useState } from "react";
import { defaultMaxPeople } from "../config";
import { money } from "../format";
import { t, type Lang } from "../i18n";
import type { Package } from "../api/types";
import { Button } from "../components/Button";
import { LangToggle } from "../components/LangToggle";
import { StepBar } from "../components/StepBar";

export interface PackageScreenProps {
  lang: Lang;
  packages: Package[];
  selectedPackageId: string | null;
  people: number | null;
  showPeopleHint: boolean;
  onSelectPackage: (id: string) => void;
  onSelectPeople: (n: number) => void;
  onNext: () => void;
  onBack: () => void;
  onToggleLang: () => void;
}

function maxPeopleFor(pkg: Package): number {
  return pkg.maxPeople ?? defaultMaxPeople;
}

export function PackageScreen({
  lang,
  packages,
  selectedPackageId,
  people,
  showPeopleHint,
  onSelectPackage,
  onSelectPeople,
  onNext,
  onBack,
  onToggleLang,
}: PackageScreenProps) {
  const [triedContinue, setTriedContinue] = useState(false);
  const selected = packages.find((p) => p.id === selectedPackageId) ?? null;
  const showInfoStep = selected?.digital ?? true;
  const maxPeople = selected ? maxPeopleFor(selected) : defaultMaxPeople;

  const sorted = [...packages].sort((a, b) => a.tier - b.tier);

  return (
    <div className="pos-screen-body">
      <header className="pos-top">
        <span className="pos-shop">{t(lang, "shopName")}</span>
        <LangToggle lang={lang} onToggle={onToggleLang} />
      </header>
      <StepBar lang={lang} showInfoStep={showInfoStep} active="package" />
      <h1 className="pos-title">{t(lang, "pkg.title")}</h1>

      <div className="pos-pkg-grid">
        {sorted.map((pkg) => {
          const isSelected = pkg.id === selectedPackageId;
          const classes = [
            "pos-pkg-card",
            isSelected ? "pos-pkg-card--selected" : "",
            pkg.highlight ? "pos-pkg-card--highlight" : "",
          ]
            .filter(Boolean)
            .join(" ");

          const posesText =
            pkg.poses == null
              ? t(lang, "pkg.posesUnlimited")
              : t(lang, "pkg.poses", { n: String(pkg.poses) });

          return (
            <button
              key={pkg.id}
              type="button"
              className={classes}
              aria-pressed={isSelected}
              onClick={() => onSelectPackage(pkg.id)}
            >
              {pkg.highlight ? <span className="pos-pkg-badge">{t(lang, "pkg.highlight")}</span> : null}
              <p className="pos-pkg-card__name">{pkg.name[lang]}</p>
              <p className="pos-pkg-card__price tabular">{money(pkg.priceVnd, lang)}</p>
              <p className="pos-pkg-card__meta">
                {t(lang, "pkg.minutes", { t: String(pkg.minutes.total) })}
              </p>
              <p className="pos-pkg-card__meta">{posesText}</p>
              <p className="pos-pkg-card__meta">{pkg.outputs[lang]}</p>
            </button>
          );
        })}
      </div>

      <section className="pos-people" aria-labelledby="people-label">
        <h2 id="people-label" className="pos-people__label">
          {t(lang, "pkg.people")}
        </h2>
        <div className="pos-people__grid">
          {Array.from({ length: maxPeople }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              className={`pos-people__btn tabular${people === n ? " pos-people__btn--on" : ""}`}
              aria-pressed={people === n}
              onClick={() => onSelectPeople(n)}
            >
              {n}
            </button>
          ))}
        </div>
        {showPeopleHint || (triedContinue && (!selectedPackageId || !people)) ? (
          <p className="pos-hint">{t(lang, "pkg.needPeople")}</p>
        ) : null}
      </section>

      <div className="pos-btn-row">
        <Button variant="ghost" onClick={onBack}>
          {t(lang, "common.back")}
        </Button>
        <Button
          onClick={() => {
            if (!selectedPackageId || !people) {
              setTriedContinue(true);
              return;
            }
            onNext();
          }}
        >
          {t(lang, "common.next")}
        </Button>
      </div>
    </div>
  );
}