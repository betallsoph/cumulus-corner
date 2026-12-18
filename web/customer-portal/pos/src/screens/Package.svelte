<script lang="ts">
  import { defaultMaxPeople } from '../config.ts';
  import { money } from '../format.ts';
  import { t, type Lang } from '../i18n.ts';
  import type { Package } from '../api/types.ts';
  import Button from '../components/Button.svelte';
  import LangToggle from '../components/LangToggle.svelte';
  import PosPeoplePicker from '../components/PosPeoplePicker.svelte';
  import StepBar from '../components/StepBar.svelte';
  import { kioskScreenFooterStyle, kioskScreenStyle } from '../kioskLayout.ts';
  import { packageTierBgClass } from '../packageTier.ts';

  let {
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
  }: {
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
  } = $props();

  let triedContinue = $state(false);

  const selected = $derived(packages.find((p) => p.id === selectedPackageId) ?? null);
  const showInfoStep = $derived(selected?.digital ?? true);
  const maxPeople = $derived(selected ? (selected.maxPeople ?? defaultMaxPeople) : defaultMaxPeople);
  const sorted = $derived([...packages].sort((a, b) => a.tier - b.tier));
</script>

<div class="pos-screen-body pos-screen-body--package" style={kioskScreenStyle}>
  <header class="pos-top" style={{ flexShrink: 0 }}>
    <span class="pos-shop">{t(lang, 'shopName')}</span>
    <LangToggle {lang} onToggle={onToggleLang} />
  </header>
  <StepBar {lang} {showInfoStep} active="package" />
  <h1 class="pos-title" style={{ flexShrink: 0 }}>
    {t(lang, 'pkg.title')}
  </h1>

  <div class="pos-pkg-grid pos-pkg-grid--fit">
    {#each sorted as pkg (pkg.id)}
      {@const isSelected = pkg.id === selectedPackageId}
      {@const posesText =
        pkg.poses == null
          ? t(lang, 'pkg.posesUnlimited')
          : t(lang, 'pkg.poses', { n: String(pkg.poses) })}
      <button
        type="button"
        class={[
          'roomio-card',
          'pos-pkg-card',
          packageTierBgClass(pkg.tier) ?? '',
          isSelected ? 'pos-pkg-card--selected' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-pressed={isSelected}
        onclick={() => onSelectPackage(pkg.id)}
      >
        {#if pkg.highlight}
          <span class="pos-roomio-label">{t(lang, 'pkg.highlight')}</span>
        {/if}
        {#if isSelected}
          <span class="pos-roomio-label">{t(lang, 'pkg.selected')}</span>
        {/if}
        <p class="pos-pkg-card__name">{pkg.name[lang]}</p>
        <p class="pos-pkg-card__price tabular">{money(pkg.priceVnd, lang)}</p>
        <p class="pos-pkg-card__meta">
          {t(lang, 'pkg.minutes', { t: String(pkg.minutes.total) })}
        </p>
        <p class="pos-pkg-card__meta">{posesText}</p>
        <p class="pos-pkg-card__meta">{pkg.outputs[lang]}</p>
      </button>
    {/each}
  </div>

  <section class="pos-people" aria-labelledby="people-label" style={{ flexShrink: 0 }}>
    <h2 id="people-label" class="pos-people__label">
      {t(lang, 'pkg.people')}
    </h2>
    <PosPeoplePicker
      {maxPeople}
      {people}
      {onSelectPeople}
      aria-labelledby="people-label"
    />
    {#if showPeopleHint || (triedContinue && (!selectedPackageId || !people))}
      <p class="pos-hint">{t(lang, 'pkg.needPeople')}</p>
    {/if}
  </section>

  <div class="pos-btn-row" style={kioskScreenFooterStyle}>
    <Button variant="ghost" onclick={onBack}>
      {t(lang, 'common.back')}
    </Button>
    <Button
      onclick={() => {
        if (!selectedPackageId || !people) {
          triedContinue = true;
          return;
        }
        onNext();
      }}
    >
      {t(lang, 'common.next')}
    </Button>
  </div>
</div>