<script lang="ts">
  let { visible }: { visible: boolean } = $props();

  let lastHb = $state('');

  $effect(() => {
    if (!visible) return;
    const id = window.setInterval(() => {
      const list = window.__posMock?.heartbeats?.() ?? [];
      const last = list[list.length - 1];
      lastHb = last != null ? JSON.stringify(last) : '';
    }, 500);
    return () => window.clearInterval(id);
  });

  const m = () => window.__posMock;
</script>

{#if visible}
  <aside class="pos-panel-dock pos-dev-panel" aria-label="Simulation panel">
    <section class="pos-dev-panel__group">
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.pay('ok')}>
        Payment OK
      </button>
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.pay('wrong')}>
        Wrong amount
      </button>
      <button
        type="button"
        class="pos-btn roomio-button bg-blue-200"
        onclick={() => m()?.pay('late-ticket')}
      >
        Late payment (with ticket)
      </button>
      <button
        type="button"
        class="pos-btn roomio-button bg-blue-200"
        onclick={() => m()?.pay('late-no-ticket')}
      >
        Late payment (no ticket)
      </button>
    </section>

    <section class="pos-dev-panel__group">
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.confirmCash()}>
        Staff confirm cash
      </button>
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.staffReset()}>
        Staff reset to idle
      </button>
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.staffCancel()}>
        Staff cancel order
      </button>
    </section>

    <section class="pos-dev-panel__group">
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.bank(false)}>
        Bank offline
      </button>
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.bank(true)}>
        Bank online
      </button>
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.hub(false)}>
        Hub down
      </button>
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.hub(true)}>
        Hub up
      </button>
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.stream(false)}>
        Live stream down
      </button>
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.stream(true)}>
        Live stream up
      </button>
    </section>

    <section class="pos-dev-panel__group">
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.queue(1)}>
        Queue +1 group
      </button>
      <button type="button" class="pos-btn roomio-button bg-blue-200" onclick={() => m()?.queue(-1)}>
        Queue −1 group
      </button>
    </section>

    <p class="pos-dev-panel__label">Latest heartbeat payload from iPad</p>
    <pre class="pos-dev-panel__hb">{lastHb || '—'}</pre>
  </aside>
{/if}