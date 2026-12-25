<script lang="ts">
  import type { RepeatEntry } from '../flow/flow.ts';
  import { pinGrouped } from '../format.ts';
  import { t, type Lang } from '../i18n.ts';
  import Button from '../components/Button.svelte';
  import Keypad from '../components/Keypad.svelte';
  import LangToggle from '../components/LangToggle.svelte';
  import StepBar from '../components/StepBar.svelte';
  import { kioskScreenFooterStyle, kioskScreenStyle } from '../kioskLayout.ts';

  let {
    lang,
    entry,
    percentOff,
    onDigit,
    onDelete,
    onClear,
    onBack,
    onToggleLang,
  }: {
    lang: Lang;
    entry: RepeatEntry;
    percentOff: number;
    onDigit: (digit: string) => void;
    onDelete: () => void;
    onClear: () => void;
    onBack: () => void;
    onToggleLang: () => void;
  } = $props();
</script>

<div class="pos-screen-body pos-screen-body--info" style={kioskScreenStyle}>
  <header class="pos-top" style={{ flexShrink: 0, marginBottom: 4 }}>
    <span class="pos-shop">{t(lang, 'shopName')}</span>
    <LangToggle {lang} onToggle={onToggleLang} />
  </header>
  <StepBar {lang} showInfoStep={true} active="package" />
  <h1 class="pos-title" style={{ marginBottom: 6, flexShrink: 0 }}>
    {t(lang, 'repeat.title')}
  </h1>

  <div class="pos-repeat">
    <div class="pos-repeat__side">
      <p class="pos-lead">{t(lang, 'repeat.body', { n: percentOff })}</p>
      <div class="pos-phone-box tabular" aria-live="polite">
        {entry.digits ? pinGrouped(entry.digits) : '\u00a0'}
      </div>
      {#if entry.checking}
        <p class="pos-lead" role="status">{t(lang, 'repeat.checking')}</p>
      {:else if entry.error}
        <p class="pos-hint" role="alert">{t(lang, `repeat.${entry.error}`)}</p>
      {/if}
    </div>
    <Keypad {lang} label={t(lang, 'repeat.title')} {onDigit} {onDelete} {onClear} />
  </div>

  <div class="pos-btn-row" style={kioskScreenFooterStyle}>
    <Button variant="ghost" onclick={onBack}>
      {t(lang, 'common.back')}
    </Button>
  </div>
</div>
