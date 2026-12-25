<script lang="ts">
  import type { Order, Package } from '../api/types.ts';
  import { money } from '../format.ts';
  import { t, type Lang } from '../i18n.ts';
  import Button from '../components/Button.svelte';
  import LangToggle from '../components/LangToggle.svelte';
  import QrCode from '../components/QrCode.svelte';
  import StepBar from '../components/StepBar.svelte';
  import AutoReturn from '../components/AutoReturn.svelte';
  import RoomioWindow from '../components/RoomioWindow.svelte';
  import { kioskScreenFooterStyle, kioskScreenStyle } from '../kioskLayout.ts';

  export type PaymentPhase =
    | 'creating'
    | 'createFailed'
    | '4a'
    | '4b'
    | '4c'
    | '4c-drop'
    | '4d';

  let {
    lang,
    phase,
    order,
    pkg,
    qrCountdownText,
    qrExpiredReturnSecLeft,
    showMockQrLabel,
    showInfoStep,
    onRetryCreate,
    onPayCash,
    onRenew,
    onChangePackage,
    onToStart,
    onToggleLang,
  }: {
    lang: Lang;
    phase: PaymentPhase;
    order: Order | null;
    pkg: Package | null;
    qrCountdownText: string;
    qrExpiredReturnSecLeft: number | null;
    showMockQrLabel: boolean;
    showInfoStep: boolean;
    onRetryCreate: () => void;
    onPayCash: () => void;
    onRenew: () => void;
    onChangePackage: () => void;
    onToStart: () => void;
    onToggleLang: () => void;
  } = $props();

  const statusId = 'pay-status-line';

  const bank = $derived(order?.bank ?? null);
  const pkgName = $derived(pkg?.name[lang] ?? order?.packageId ?? '');
</script>

<div class="pos-screen-body" style={kioskScreenStyle}>
  <header class="pos-top">
    <span class="pos-shop">{t(lang, 'shopName')}</span>
    <LangToggle {lang} onToggle={onToggleLang} />
  </header>
  <StepBar {lang} {showInfoStep} active="payment" />
  <h1 class="pos-title">{t(lang, 'pay.title')}</h1>

  <div class="pos-pay__status" id={statusId} aria-live="polite">
    {#if phase === 'creating'}{t(lang, 'pay.creating')}{/if}
    {#if phase === 'createFailed'}{t(lang, 'pay.createFailed')}{/if}
    {#if phase === '4a'}{t(lang, 'pay.waiting')}{/if}
    {#if phase === '4b'}{t(lang, 'pay.expiredTitle')}{/if}
    {#if phase === '4c'}{t(lang, 'pay.bankOffTitle')}{/if}
    {#if phase === '4c-drop'}{t(lang, 'pay.bankDropBody', { code: order?.code ?? '' })}{/if}
    {#if phase === '4d'}{t(lang, 'pay.hubLost')}{/if}
  </div>

  {#if phase === 'createFailed'}
    <div class="pos-btn-row">
      <Button onclick={onRetryCreate}>{t(lang, 'pay.retry')}</Button>
      <Button variant="secondary" onclick={onPayCash}>
        {t(lang, 'pay.cash')}
      </Button>
    </div>
  {/if}

  {#if phase === '4c'}
    <p class="pos-lead">{t(lang, 'pay.bankOffBody')}</p>
    <Button block onclick={onPayCash}>
      {t(lang, 'pay.cash')}
    </Button>
  {/if}

  {#if phase === '4c-drop'}
    <Button block onclick={onPayCash}>
      {t(lang, 'pay.cash')}
    </Button>
  {/if}

  {#if (phase === '4a' || phase === '4d') && bank}
    <div class="pos-pay pos-pay--qr" style={{ flex: '1 1 auto', minHeight: 0, overflow: 'hidden' }}>
      <div class="pos-pay__qr" style={{ flexShrink: 0 }}>
        <RoomioWindow>
          <QrCode {lang} payload={bank.qrPayload} showMockLabel={showMockQrLabel} />
        </RoomioWindow>
      </div>
      <div class="pos-pay__side" style={{ minHeight: 0, overflow: 'hidden' }}>
        <p class="pos-lead">
          {t(lang, 'pay.summary', {
            package: pkgName,
            people: String(order?.people ?? ''),
          })}
        </p>
        <p class="pos-muted">
          {order?.discountVnd
            ? t(lang, 'pay.amountDiscounted', { amount: money(order.discountVnd, lang) })
            : t(lang, 'pay.amount')}
        </p>
        <p class="pos-pay__amount tabular">{money(order?.amountVnd ?? 0, lang)}</p>
        <p class="pos-muted">{t(lang, 'pay.note')}</p>
        <p class="tabular">{bank.transferNote}</p>
        <p class="pos-lead">{t(lang, 'pay.howTo')}</p>
        <p class="tabular">
          {t(lang, 'pay.timeLeft', { t: qrCountdownText })}
        </p>
        <div class="pos-btn-row" style={kioskScreenFooterStyle}>
          <Button variant="secondary" onclick={onPayCash}>
            {t(lang, 'pay.cash')}
          </Button>
          <Button variant="ghost" onclick={onChangePackage}>
            {t(lang, 'pay.changePackage')}
          </Button>
        </div>
      </div>
    </div>
  {/if}

  {#if phase === '4b'}
    <div style={kioskScreenFooterStyle}>
      <p class="pos-lead">{t(lang, 'pay.expiredBody')}</p>
      {#if qrExpiredReturnSecLeft != null}
        <AutoReturn {lang} secondsLeft={qrExpiredReturnSecLeft} />
      {/if}
      <div class="pos-btn-row">
        <Button
          onpointerdown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            onRenew();
          }}
        >
          {t(lang, 'pay.renew')}
        </Button>
        <Button variant="secondary" onclick={onPayCash}>
          {t(lang, 'pay.cash')}
        </Button>
        <Button variant="ghost" onclick={onToStart}>
          {t(lang, 'pay.toStart')}
        </Button>
      </div>
    </div>
  {/if}
</div>