<script lang="ts">
  import type { Order } from '../api/types.ts';
  import { t, type Lang } from '../i18n.ts';
  import Button from '../components/Button.svelte';
  import AutoReturn from '../components/AutoReturn.svelte';
  import { kioskScreenFooterStyle, kioskScreenStyle } from '../kioskLayout.ts';

  export type CounterReason = 'wrong_amount' | 'paid_late' | 'cancelled';

  let {
    lang,
    order,
    reason,
    counterReturnSecLeft,
    onDone,
  }: {
    lang: Lang;
    order: Order;
    reason: CounterReason;
    counterReturnSecLeft: number;
    onDone: () => void;
  } = $props();

  function reasonMessage(r: CounterReason): string {
    switch (r) {
      case 'wrong_amount':
        return t(lang, 'counter.wrongAmount');
      case 'paid_late':
        return t(lang, 'counter.late');
      case 'cancelled':
        return t(lang, 'counter.cancelled');
    }
  }
</script>

<div class="pos-screen-body" style={kioskScreenStyle}>
  <h1 class="pos-title">{t(lang, 'counter.title')}</h1>
  <p class="pos-counter-msg">{reasonMessage(reason)}</p>
  <p class="pos-muted">{t(lang, 'common.codeLabel')}</p>
  <p class="pos-code tabular">{order.code}</p>
  <div style={kioskScreenFooterStyle}>
    <Button block onclick={onDone}>
      {t(lang, 'common.done')}
    </Button>
    <AutoReturn {lang} secondsLeft={counterReturnSecLeft} />
  </div>
</div>