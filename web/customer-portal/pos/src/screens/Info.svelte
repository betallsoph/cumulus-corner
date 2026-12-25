<script lang="ts">
  import { onMount } from 'svelte';
  import { phoneTyping } from '../format.ts';
  import { isValidVnMobile } from '../phone.ts';
  import { t, type Lang } from '../i18n.ts';
  import Button from '../components/Button.svelte';
  import Keypad from '../components/Keypad.svelte';
  import LangToggle from '../components/LangToggle.svelte';
  import StepBar from '../components/StepBar.svelte';
  import { kioskScreenFooterStyle, kioskScreenStyle } from '../kioskLayout.ts';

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

  let landscape = $state(
    typeof window !== 'undefined' ? window.matchMedia('(orientation: landscape)').matches : false,
  );

  const mainRowStyle = $derived(
    landscape
      ? ({
          display: 'flex',
          flex: '1 1 auto',
          minHeight: 0,
          overflow: 'hidden',
          gap: 16,
          alignItems: 'stretch',
        } as const)
      : undefined,
  );

  const columnStyle = $derived(
    landscape
      ? ({
          flex: '1 1 0',
          minWidth: 0,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        } as const)
      : undefined,
  );

  onMount(() => {
    const mq = window.matchMedia('(orientation: landscape)');
    const onChange = () => {
      landscape = mq.matches;
    };
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  });
</script>

<div class="pos-screen-body pos-screen-body--info" style={kioskScreenStyle}>
  <header class="pos-top" style={{ flexShrink: 0, marginBottom: 4 }}>
    <span class="pos-shop">{t(lang, 'shopName')}</span>
    <LangToggle {lang} onToggle={onToggleLang} />
  </header>
  <StepBar {lang} showInfoStep={true} active="info" />
      <h1 class="pos-title" style={{ marginBottom: 6, flexShrink: 0 }}>
    {t(lang, 'info.title')}
  </h1>
      <p class="pos-lead" style={{ marginBottom: 8, flexShrink: 0 }}>
    {t(lang, 'info.body')}
  </p>

  <div style={mainRowStyle}>
    <div style={columnStyle}>
      <div class="pos-phone-box tabular" aria-live="polite" style={{ margin: '0 0 8px' }}>
        {display}
      </div>
      {#if showInvalid && phoneDigits.length > 0 && !valid}
        <p class="pos-hint" role="alert">
          {t(lang, 'info.invalid')}
        </p>
      {/if}

      <label
        class="pos-consent flex cursor-pointer items-center gap-2 rounded-lg border-2 border-black bg-white px-3 py-2 font-bold shadow-secondary"
        style={{ margin: landscape ? '8px 0 0' : '8px 0 12px' }}
      >
        <input
          type="checkbox"
          checked={consent}
          onchange={onToggleConsent}
          class="h-4.5 w-4.5 shrink-0 origin-center scale-[1.56] cursor-pointer rounded border-2 border-black text-black focus:ring-blue-300"
        />
        <span>{t(lang, 'info.consent')}</span>
      </label>

      {#if landscape}
        <div style={{ ...kioskScreenFooterStyle, paddingTop: '4px' }}>
          <div class="pos-btn-row" style={{ marginTop: 4 }}>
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
      {/if}
    </div>

    <div
      style={landscape
        ? ({ flex: '0 0 auto', alignSelf: 'flex-start', paddingBottom: '44px' } as const)
        : undefined}
    >
      <Keypad {lang} label={t(lang, 'info.title')} {onDigit} {onDelete} {onClear} />
    </div>
  </div>

  {#if !landscape}
    <div style={kioskScreenFooterStyle}>
      <div class="pos-btn-row" style={{ marginTop: 8 }}>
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
  {/if}
</div>