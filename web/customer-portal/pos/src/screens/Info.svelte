<script lang="ts">
  import { phoneTyping } from '../format.ts';
  import { isValidVnMobile } from '../phone.ts';
  import { t, type Lang } from '../i18n.ts';
  import Button from '../components/Button.svelte';
  import Keypad from '../components/Keypad.svelte';
  import LangToggle from '../components/LangToggle.svelte';
  import StepBar from '../components/StepBar.svelte';

  let {
    lang,
    phoneDigits,
    consent,
    showInvalid,
    onDigit,
    onDelete,
    onClear,
    onToggleConsent,
    onNext,
    onSkip,
    onBack,
    onToggleLang,
  }: {
    lang: Lang;
    phoneDigits: string;
    consent: boolean;
    showInvalid: boolean;
    onDigit: (digit: string) => void;
    onDelete: () => void;
    onClear: () => void;
    onToggleConsent: () => void;
    onNext: () => void;
    onSkip: () => void;
    onBack: () => void;
    onToggleLang: () => void;
  } = $props();

  const display = $derived(phoneDigits ? phoneTyping(phoneDigits) : '\u00a0');
  const valid = $derived(isValidVnMobile(phoneDigits));
  const canNext = $derived(valid && consent);
</script>

<div class="pos-screen-body pos-screen-body--info">
  <header class="pos-top">
    <span class="pos-shop">{t(lang, 'shopName')}</span>
    <LangToggle {lang} onToggle={onToggleLang} />
  </header>
  <StepBar {lang} showInfoStep={true} active="info" />
  <h1 class="pos-title">
    {t(lang, 'info.title')}
  </h1>
  <p class="pos-lead">
    {t(lang, 'info.body')}
  </p>

  <div class="pos-typing">
    <div class="pos-typing__side">
      <div class="pos-phone-box tabular" aria-live="polite">
        {display}
      </div>
      {#if showInvalid && phoneDigits.length > 0 && !valid}
        <p class="pos-hint" role="alert">
          {t(lang, 'info.invalid')}
        </p>
      {/if}

      <label
        class="pos-consent flex cursor-pointer items-center gap-2 rounded-lg border-2 border-black bg-white px-3 py-2 font-bold shadow-secondary"
      >
        <input
          type="checkbox"
          checked={consent}
          onchange={onToggleConsent}
          class="h-4.5 w-4.5 shrink-0 origin-center scale-[1.56] cursor-pointer rounded border-2 border-black text-black focus:ring-blue-300"
        />
        <span>{t(lang, 'info.consent')}</span>
      </label>

      <div class="pos-footer">
        <div class="pos-btn-row">
          <Button variant="ghost" onclick={onBack}>
            {t(lang, 'common.back')}
          </Button>
          <Button onclick={onNext} disabled={!canNext}>
            {t(lang, 'common.next')}
          </Button>
        </div>

        <Button block variant="secondary" onclick={onSkip}>
          {t(lang, 'info.skip')}
        </Button>
        <p class="pos-skip-note">{t(lang, 'info.skipNote')}</p>
      </div>
    </div>

    <Keypad {lang} label={t(lang, 'info.title')} {onDigit} {onDelete} {onClear} />
  </div>
</div>