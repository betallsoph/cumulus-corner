<script lang="ts">
  import { t, type Lang } from '../i18n.ts';
  import { kioskScreenStyle } from '../kioskLayout.ts';

  export type PausedReason = 'hub' | 'unauthorized';

  let {
    lang,
    reason,
    orderCode,
  }: {
    lang: Lang;
    reason: PausedReason;
    orderCode: string | null;
  } = $props();
</script>

<div class="pos-screen-body" style={kioskScreenStyle}>
  <h1 class="pos-title">{t(lang, 'paused.title')}</h1>
  <p class="pos-counter-msg">{t(lang, 'paused.body')}</p>
  {#if reason === 'unauthorized'}
    <p class="pos-counter-msg">{t(lang, 'paused.unauthorized')}</p>
  {/if}
  {#if orderCode}
    <p class="pos-counter-msg">{t(lang, 'paused.order', { code: orderCode })}</p>
  {/if}
</div>