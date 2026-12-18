<script lang="ts">
  import type { Order } from '../api/types.ts';
  import { clockTime, phoneMasked, pinGrouped } from '../format.ts';
  import { t, type Lang } from '../i18n.ts';
  import Button from '../components/Button.svelte';
  import AutoReturn from '../components/AutoReturn.svelte';
  import RoomioWindow from '../components/RoomioWindow.svelte';
  import { kioskScreenFooterStyle, kioskScreenStyle } from '../kioskLayout.ts';

  let {
    lang,
    order,
    doneReturnSecLeft,
    onDone,
  }: {
    lang: Lang;
    order: Order;
    doneReturnSecLeft: number;
    onDone: () => void;
  } = $props();

  const windowTightStyle = { padding: '12px 14px', textAlign: 'center' as const };

  const doneValueStyle = {
    margin: 0,
    whiteSpace: 'nowrap' as const,
    fontSize: 'clamp(36px, 7.8vw, 72px)',
    fontWeight: 700,
    lineHeight: 1.05,
    letterSpacing: '0.02em',
  };

  const ticket = $derived(order.ticket);
  const pinDisplay = $derived(ticket ? pinGrouped(ticket.pin) : '');
  const expireTime = $derived(ticket ? clockTime(ticket.expiresAt, lang) : '');
  const zaloLine = $derived(
    order.zaloPhone != null ? t(lang, 'done.zalo', { phone: phoneMasked(order.zaloPhone) }) : null,
  );
</script>

{#if ticket}
  <div class="pos-screen-body" style={kioskScreenStyle}>
    <h1 class="pos-title" style={{ marginBottom: 10, flexShrink: 0 }}>
      {t(lang, 'done.title')}
    </h1>

    <div
      class="pos-done-blocks"
      style={{
        display: 'grid',
        gap: 12,
        margin: '8px 0 12px',
        flexShrink: 0,
        gridTemplateColumns: '1fr 1fr',
      }}
    >
      <RoomioWindow class="pos-done-block">
        <div style={windowTightStyle}>
          <p class="pos-done-block__label">{t(lang, 'done.queueLabel')}</p>
          <p class="pos-display tabular" style={doneValueStyle}>
            {ticket.queueNumber}
          </p>
        </div>
      </RoomioWindow>
      <RoomioWindow class="pos-done-block">
        <div style={windowTightStyle}>
          <p class="pos-done-block__label">{t(lang, 'done.pinLabel')}</p>
          <p class="pos-display tabular" style={doneValueStyle}>
            {pinDisplay}
          </p>
        </div>
      </RoomioWindow>
    </div>

    <div style={{ flex: '1 1 auto', minHeight: 0, overflow: 'hidden' }}>
      <p style={{ margin: '0 0 6px' }}>{t(lang, 'done.queueHint', { q: ticket.queueNumber })}</p>
      <p style={{ margin: '0 0 6px' }}>{t(lang, 'done.pinHint', { time: expireTime })}</p>
      <p class="pos-muted" style={{ margin: '0 0 6px' }}>
        {t(lang, 'done.photoHint')}
      </p>
      {#if zaloLine}
        <p style={{ margin: 0 }}>{zaloLine}</p>
      {/if}
    </div>

    <div style={kioskScreenFooterStyle}>
      <Button block onclick={onDone}>
        {t(lang, 'common.done')}
      </Button>
      <AutoReturn {lang} secondsLeft={doneReturnSecLeft} />
    </div>
  </div>
{/if}