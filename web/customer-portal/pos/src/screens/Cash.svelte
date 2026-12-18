<script lang="ts">
  import type { Order } from '../api/types.ts';
  import { money } from '../format.ts';
  import { t, type Lang } from '../i18n.ts';
  import Button from '../components/Button.svelte';
  import AutoReturn from '../components/AutoReturn.svelte';
  import { kioskScreenFooterStyle, kioskScreenStyle } from '../kioskLayout.ts';

  let {
    lang,
    order,
    cashReturnSecLeft,
    onDone,
  }: {
    lang: Lang;
    order: Order;
    cashReturnSecLeft: number;
    onDone: () => void;
  } = $props();
</script>

<div class="pos-screen-body" style={kioskScreenStyle}>
  <h1 class="pos-title">{t(lang, 'cash.title')}</h1>
  <p class="pos-muted">{t(lang, 'common.codeLabel')}</p>
  <p class="pos-code tabular">{order.code}</p>
  <p class="pos-pay__amount tabular">{money(order.amountVnd, lang)}</p>
  <p class="pos-counter-msg">
    {t(lang, 'cash.body', { amount: money(order.amountVnd, lang) })}
  </p>
  <div style={kioskScreenFooterStyle}>
    <Button block onclick={onDone}>
      {t(lang, 'common.done')}
    </Button>
    <AutoReturn {lang} secondsLeft={cashReturnSecLeft} />
  </div>
</div>