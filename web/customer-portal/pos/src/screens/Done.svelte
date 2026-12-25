<script lang="ts">
  import type { Order } from '../api/types.ts';
  import { clockTime, phoneMasked, pinGrouped } from '../format.ts';
  import { t, type Lang } from '../i18n.ts';
  import Button from '../components/Button.svelte';
  import AutoReturn from '../components/AutoReturn.svelte';
  import RoomioWindow from '../components/RoomioWindow.svelte';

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

  const ticket = $derived(order.ticket);
  const pinDisplay = $derived(ticket ? pinGrouped(ticket.pin) : '');
  const expireTime = $derived(ticket ? clockTime(ticket.expiresAt, lang) : '');
  const zaloLine = $derived(
    order.zaloPhone != null ? t(lang, 'done.zalo', { phone: phoneMasked(order.zaloPhone) }) : null,
  );
</script>

{#if ticket}
  <div class="pos-screen-body">
    <h1 class="pos-title">
      {t(lang, 'done.title')}
    </h1>

    <div class="pos-done-blocks">
      <RoomioWindow class="pos-done-block">
        <div class="pos-done-block__body">
          <p class="pos-done-block__label">{t(lang, 'done.queueLabel')}</p>
          <p class="pos-display tabular">
            {ticket.queueNumber}
          </p>
        </div>
      </RoomioWindow>
      <RoomioWindow class="pos-done-block">
        <div class="pos-done-block__body">
          <p class="pos-done-block__label">{t(lang, 'done.pinLabel')}</p>
          <p class="pos-display tabular">
            {pinDisplay}
          </p>
        </div>
      </RoomioWindow>
    </div>

    <div class="pos-done-hints">
      <p>{t(lang, 'done.queueHint', { q: ticket.queueNumber })}</p>
      <p>{t(lang, 'done.pinHint', { time: expireTime })}</p>
      <p class="pos-muted">
        {t(lang, 'done.photoHint')}
      </p>
      {#if zaloLine}
        <p>{zaloLine}</p>
      {/if}
    </div>

    <div class="pos-footer">
      <Button block onclick={onDone}>
        {t(lang, 'common.done')}
      </Button>
      <AutoReturn {lang} secondsLeft={doneReturnSecLeft} />
    </div>
  </div>
{/if}