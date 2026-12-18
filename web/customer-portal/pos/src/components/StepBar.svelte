<script lang="ts">
  import { t, type Lang } from '../i18n.ts';

  let {
    lang,
    showInfoStep,
    active,
  }: {
    lang: Lang;
    showInfoStep: boolean;
    active: 'package' | 'info' | 'payment';
  } = $props();

  const steps = $derived(
    [
      { id: 'package' as const, key: 'steps.package' as const },
      ...(showInfoStep ? [{ id: 'info' as const, key: 'steps.info' as const }] : []),
      { id: 'pay' as const, key: 'steps.pay' as const },
    ] as const,
  );
</script>

<div class="roomio-tabs pos-steps" role="tablist" aria-label={t(lang, 'steps.package')}>
  {#each steps as step (step.id)}
    {@const isActive =
      (step.id === 'package' && active === 'package') ||
      (step.id === 'info' && active === 'info') ||
      (step.id === 'pay' && active === 'payment')}
    <span
      role="tab"
      aria-selected={isActive}
      class="roomio-tab{isActive ? ' roomio-tab-active' : ''}{isActive ? ' pos-steps__active' : ''}"
      style="font-size: 20px"
    >
      {t(lang, step.key)}
    </span>
  {/each}
</div>