import { useState } from "react";
import { defaultMaxPeople } from "../config";
import { money } from "../format";
import { t, type Lang } from "../i18n";
import type { Package } from "../api/types";
import { Button } from "../components/Button";
import { LangToggle } from "../components/LangToggle";
import { PosPeoplePicker } from "../components/PosPeoplePicker";
import { StepBar } from "../components/StepBar";
import { kioskScreenFooterStyle, kioskScreenStyle } from "../kioskLayout.ts";
import { packageTierBgClass } from "../packageTier.ts";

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

const pkgGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
  gap: 8,
  marginBottom: 10,
  flexShrink: 0,
} as const;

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
    <div className="pos-screen-body" style={kioskScreenStyle}>
      <header className="pos-top" style={{ flexShrink: 0, marginBottom: 4 }}>
        <span className="pos-shop">{t(lang, "shopName")}</span>
        <LangToggle lang={lang} onToggle={onToggleLang} />
      </header>
      <StepBar lang={lang} showInfoStep={showInfoStep} active="package" />
      <h1 className="pos-title" style={{ marginBottom: 8, flexShrink: 0 }}>
        {t(lang, "pkg.title")}
      </h1>

      <div className="pos-pkg-grid" style={pkgGridStyle}>
        {sorted.map((pkg) => {
          const isSelected = pkg.id === selectedPackageId;
          const classes = [
            "roomio-card",
            "pos-pkg-card",
            packageTierBgClass(pkg.tier) ?? "",
            isSelected ? "pos-pkg-card--selected" : "",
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
              {pkg.highlight ? (
                <span className="text-sm font-black text-blue-600">{t(lang, "pkg.highlight")}</span>
              ) : null}
              {isSelected ? (
                <span className="text-sm font-black text-blue-600">{t(lang, "pkg.selected")}</span>
              ) : null}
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

      <section className="pos-people" aria-labelledby="people-label" style={{ flexShrink: 0, marginBottom: 8 }}>
        <h2 id="people-label" className="pos-people__label" style={{ marginBottom: 8 }}>
          {t(lang, "pkg.people")}
        </h2>
        <PosPeoplePicker
          maxPeople={maxPeople}
          people={people}
          onSelectPeople={onSelectPeople}
          aria-labelledby="people-label"
        />
        {showPeopleHint || (triedContinue && (!selectedPackageId || !people)) ? (
          <p className="pos-hint">{t(lang, "pkg.needPeople")}</p>
        ) : null}
      </section>

      <div className="pos-btn-row" style={kioskScreenFooterStyle}>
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