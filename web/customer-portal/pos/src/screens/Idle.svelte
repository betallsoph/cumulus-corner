<script lang="ts">
  import { onMount } from 'svelte';
  import { slideSec } from '../config.ts';
  import { t, type Lang } from '../i18n.ts';
  import type { PosStatus } from '../api/types.ts';
  import Button from '../components/Button.svelte';
  import RoomioWindow from '../components/RoomioWindow.svelte';
  import { kioskScreenStyle } from '../kioskLayout.ts';

  const SAMPLE_COUNT = 4;

  const idleRootStyle = {
    ...kioskScreenStyle,
    padding: '10px 16px 12px',
    gap: 10,
  } as const;

  const idleStageStyle = {
    position: 'relative' as const,
    flex: '1 1 auto',
    minHeight: 0,
    overflow: 'hidden',
  };

  const idleStartsStyle = {
    maxWidth: '100%',
    width: '100%',
  } as const;

  const idleStartButtonStyle = {
    whiteSpace: 'nowrap',
    lineHeight: '64px',
  } as const;

  let {
    lang,
    queue,
    onStartVi,
    onStartEn,
  }: {
    lang: Lang;
    queue: PosStatus['queue'] | undefined;
    onStartVi: () => void;
    onStartEn: () => void;
  } = $props();

  let slideIndex = $state(0);

  function queueLine(q: PosStatus['queue'] | undefined): string | null {
    if (q === undefined) return null;
    if (q === null) return null;
    if (q.groupsWaiting <= 0) return t(lang, 'idle.queueEmpty');
    if (q.groupsWaiting === 1) {
      return t(lang, 'idle.queueOne', { m: String(q.estimatedMinutes) });
    }
    return t(lang, 'idle.queue', {
      n: String(q.groupsWaiting),
      m: String(q.estimatedMinutes),
    });
  }

  const queueText = $derived(queueLine(queue));

  onMount(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let id: number | undefined;

    const start = () => {
      if (id != null) return;
      id = window.setInterval(() => {
        slideIndex = (slideIndex + 1) % SAMPLE_COUNT;
      }, slideSec * 1000);
    };
    const stop = () => {
      if (id != null) {
        window.clearInterval(id);
        id = undefined;
      }
    };
    const onVis = () => {
      if (document.hidden) stop();
      else start();
    };

    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVis);
    };
  });

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
</script>

<div class="pos-idle" style={idleRootStyle}>
  <RoomioWindow
    class="pos-idle__stage-wrap"
    style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}
  >
    <div class="pos-idle__stage" style={idleStageStyle} aria-hidden="true">
      {#each Array.from({ length: SAMPLE_COUNT }, (_, i) => i) as i (i)}
        <img
          class="pos-idle__slide{i === (reducedMotion ? 0 : slideIndex) ? ' pos-idle__slide--on' : ''}"
          src={`${import.meta.env.BASE_URL}samples/sample-${i + 1}.svg`}
          alt=""
          decoding="async"
        />
      {/each}
    </div>
  </RoomioWindow>
  <div class="pos-idle__overlay" style={{ flexShrink: 0, padding: '8px 0 0' }}>
    <p class="pos-shop">{t(lang, 'shopName')}</p>
    {#if queueText}
      <p class="pos-idle__queue">{queueText}</p>
    {/if}
    <div class="pos-idle__starts" style={idleStartsStyle}>
      <Button block style={idleStartButtonStyle} onclick={onStartVi}>
        {t(lang, 'idle.startVi')}
      </Button>
      <Button block style={idleStartButtonStyle} variant="secondary" onclick={onStartEn}>
        {t(lang, 'idle.startEn')}
      </Button>
    </div>
  </div>
</div>