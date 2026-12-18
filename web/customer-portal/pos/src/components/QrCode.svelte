<script lang="ts">
  import qrFactory from 'qrcode-generator';
  import { t, type Lang } from '../i18n.ts';

  let {
    lang,
    payload,
    showMockLabel,
  }: {
    lang: Lang;
    payload: string;
    showMockLabel: boolean;
  } = $props();

  const svgMarkup = $derived.by(() => {
    const qr = qrFactory(0, 'M');
    qr.addData(payload);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2 });
  });
</script>

<div class="pos-qr-wrap">
  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
  {@html svgMarkup}
  {#if showMockLabel}
    <p class="pos-qr-mock-label">{t(lang, 'pay.mockQr')}</p>
  {/if}
</div>