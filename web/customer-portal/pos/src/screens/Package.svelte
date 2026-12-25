<script lang="ts">
  import { defaultMaxPeople } from '../config.ts';
  import { money } from '../format.ts';
  import { t, type Lang } from '../i18n.ts';
  import type { Package, RepeatOffer } from '../api/types.ts';
  import Button from '../components/Button.svelte';
  import LangToggle from '../components/LangToggle.svelte';
  import PrintArt from '../components/PrintArt.svelte';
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
    repeatPercentOff,
    repeatOffer,
    onOpenRepeat,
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
    repeatPercentOff: number;
    repeatOffer: RepeatOffer | null;
    onOpenRepeat: () => void;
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
        {#if isSelected || pkg.highlight}
          <span class="pos-pkg-card__tag">{t(lang, isSelected ? 'pkg.selected' : 'pkg.highlight')}</span>
        {/if}
        <PrintArt prints={pkg.prints} digital={pkg.digital} tier={pkg.tier} />
        <p class="pos-pkg-card__name">{pkg.name[lang]}</p>
        <p class="pos-pkg-card__price tabular">
          {#if repeatOffer}
            {money(repeatOffer.prices[pkg.id] ?? pkg.priceVnd, lang)}
            <s class="pos-pkg-card__full-price">{money(pkg.priceVnd, lang)}</s>
          {:else}
            {money(pkg.priceVnd, lang)}
          {/if}
        </p>
        <p class="pos-pkg-card__meta pos-pkg-card__meta--prints">
          {t(lang, `pkg.prints.${pkg.prints.shape}`, { n: pkg.prints.count })}
        </p>
        <p class="pos-pkg-card__meta">
          {t(lang, 'pkg.minutesShort', { t: String(pkg.minutes.total) })}
        </p>
      </button>
    {/each}
  </div>

  <p class="pos-pkg-detail" aria-live="polite">
    {#if selected}
      <strong>{selected.name[lang]}</strong>:
      {t(lang, 'pkg.minutes', { t: String(selected.minutes.total) })}.
      {selected.poses == null
        ? t(lang, 'pkg.posesUnlimited')
        : t(lang, 'pkg.poses', { n: String(selected.poses) })}. {selected.outputs[lang]}.
    {:else}
      {t(lang, 'pkg.tapForDetail')}
    {/if}
  </p>

  <section class="pos-people" aria-labelledby="people-label" style={{ flexShrink: 0 }}>
    <h2 id="people-label" class="pos-people__label">
      {t(lang, 'pkg.people')}
    </h2>
    <div class="pos-people__row">
      <PosPeoplePicker
        {maxPeople}
        {people}
        {onSelectPeople}
        aria-labelledby="people-label"
      />
      {#if repeatOffer}
        <p class="pos-repeat-applied" role="status">
          {t(lang, 'repeat.applied', { n: repeatOffer.percentOff })}
        </p>
      {:else if repeatPercentOff > 0}
        <Button variant="secondary" class="pos-repeat-open" onclick={onOpenRepeat}>
          {t(lang, 'repeat.open', { n: repeatPercentOff })}
        </Button>
      {/if}
    </div>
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