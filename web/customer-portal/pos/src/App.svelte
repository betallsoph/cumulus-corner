<script lang="ts">
  import { onMount } from 'svelte';
  import { SvelteURLSearchParams } from 'svelte/reactivity';
  import { loadPosApi, posApiBase } from './api/index.ts';
  import { clearCurrentOrderId } from './storage.ts';
  import type { Catalog, Package, PosApi } from './api/types.ts';
  import { now as clockNow } from './clock.ts';
  import IdleWarning from './components/IdleWarning.svelte';
  import MockBanner from './components/MockBanner.svelte';
  import { idleTimeoutSec, qrExpiredReturnSec } from './config.ts';
  import { countdown } from './format.ts';
  import { FlowController } from './flow/flowController.ts';
  import type { FlowEvent, FlowState, PaymentPhase } from './flow/flow.ts';
  import type { Lang } from './i18n.ts';
  import { isValidVnMobile } from './phone.ts';
  import IdleScreen from './screens/Idle.svelte';
  import PackageScreen from './screens/Package.svelte';
  import RepeatCodeScreen from './screens/RepeatCode.svelte';
  import InfoScreen from './screens/Info.svelte';
  import PaymentScreen from './screens/Payment.svelte';
  import DoneScreen from './screens/Done.svelte';
  import CashScreen from './screens/Cash.svelte';
  import CounterScreen from './screens/Counter.svelte';
  import PausedScreen from './screens/Paused.svelte';
  import MockPanel from './api/mock/Panel.svelte';
  import { clearMockPersisted } from './api/mock/persist.ts';
  import { readDemoFromLocation } from './api/mock/scenarios.ts';
  import { kioskMainStyle, kioskShellStyle } from './kioskLayout.ts';
  import { installDocumentTapFeedback } from './documentTapFeedback.ts';

  const buildUsesMock = !(
    import.meta.env.VITE_POS_API && String(import.meta.env.VITE_POS_API).trim() !== ''
  );

  function nowMs(): number {
    return clockNow().getTime();
  }

  function secUntil(deadlineMs: number | null, now: number): number {
    if (deadlineMs == null) return 0;
    return Math.max(0, Math.ceil((deadlineMs - now) / 1000));
  }

  function findPackage(catalog: Catalog | null, id: string | null): Package | null {
    if (!catalog || !id) return null;
    return catalog.packages.find((p) => p.id === id) ?? null;
  }

  function panelFromUrl(): boolean {
    if (typeof location === 'undefined') return false;
    return new URLSearchParams(location.search).get('panel') === '1';
  }

  let api = $state<PosApi | null>(null);
  let flowState = $state<FlowState | null>(null);
  let flowController = $state<FlowController | null>(null);

  const mockMode = $derived(buildUsesMock && !posApiBase());
  const panel = $derived(buildUsesMock && panelFromUrl());
  const scenarioName = $derived(buildUsesMock ? readDemoFromLocation() : 'demo');

  const now = $derived.by(() => {
    void flowState;
    return nowMs();
  });

  const selectedPkg = $derived(
    flowState
      ? findPackage(
          flowState.catalog,
          flowState.selectedPackageId ?? flowState.order?.packageId ?? null,
        )
      : null,
  );
  const showInfoStep = $derived(selectedPkg?.digital === true);

  const warnSecondsLeft = $derived(
    flowState ? idleTimeoutSec - (now - flowState.lastTouchAt) / 1000 : 0,
  );

  const doneReturnSecLeft = $derived(
    flowState
      ? (flowState.doneReturnRemainingSec ?? secUntil(flowState.doneReturnAt, now))
      : 0,
  );

  const cashReturnSecLeft = $derived(flowState ? secUntil(flowState.cashReturnAt, now) : 0);
  const counterReturnSecLeft = $derived(
    flowState ? secUntil(flowState.counterReturnAt, now) : 0,
  );

  const qrExpiredReturnSecLeft = $derived(
    flowState && flowState.qrExpiredIdleAt != null
      ? secUntil(flowState.qrExpiredIdleAt + qrExpiredReturnSec * 1000, now)
      : null,
  );

  const qrCountdownText = $derived.by(() => {
    const bankExpiresAt = flowState?.order?.bank?.expiresAt;
    return bankExpiresAt ? countdown(new Date(bankExpiresAt).getTime() - now) : '00:00';
  });

  const paymentPhase = $derived((flowState?.paymentPhase ?? 'creating') as PaymentPhase);

  const infoShowInvalid = $derived(
    flowState
      ? flowState.phoneDigits.length >= 10 && !isValidVnMobile(flowState.phoneDigits)
      : false,
  );

  const shellClass = $derived(
    ['pos-shell', 'roomio-grid-bg', panel ? 'pos-shell--with-panel' : '', mockMode ? 'pos-shell--banner' : '']
      .filter(Boolean)
      .join(' '),
  );

  function emit(event: FlowEvent): void {
    flowController?.dispatch(event);
  }

  function toggleLang(): void {
    if (!flowState) return;
    const lang: Lang = flowState.lang === 'vi' ? 'en' : 'vi';
    emit({ type: 'setLang', lang });
  }

  $effect(() => {
    if (!api) return;
    const ctrl = new FlowController(api);
    flowController = ctrl;
    const unsub = ctrl.subscribe((s) => {
      flowState = s;
    });
    return () => {
      unsub();
      ctrl.destroy();
      flowController = null;
    };
  });

  $effect(() => {
    if (!flowState) return;
    document.documentElement.lang = flowState.lang;
  });

  $effect(() => {
    if (!mockMode) return;
    const key = 'pos.activeDemo';
  const sn = scenarioName;
    try {
      const params = new SvelteURLSearchParams(
        typeof location !== 'undefined' ? location.search : '',
      );
      const freshVisit = params.get('fresh') === '1';
      if (freshVisit) {
        params.delete('fresh');
        const next = `${location.pathname}${params.toString() ? `?${params}` : ''}${location.hash}`;
        history.replaceState(null, '', next);
        clearCurrentOrderId();
        clearMockPersisted();
        window.__posMock?.resetRuntime?.();
        sessionStorage.setItem(key, sn);
        return;
      }
      const prev = sessionStorage.getItem(key);
      if (prev !== sn) {
        sessionStorage.setItem(key, sn);
        clearCurrentOrderId();
        clearMockPersisted();
      }
    } catch {
      // page still runs
    }
  });

  onMount(() => {
    const removeTap = installDocumentTapFeedback();

    const blockContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };
    document.addEventListener('contextmenu', blockContextMenu);

    let cancelled = false;
    void loadPosApi().then((loaded) => {
      if (!cancelled) api = loaded;
    });

    return () => {
      cancelled = true;
      removeTap();
      document.removeEventListener('contextmenu', blockContextMenu);
    };
  });
</script>

{#if api && flowState}
  <div class={shellClass} style={kioskShellStyle}>
    <div class="pos-main" style={kioskMainStyle}>
      <div class="pos-screen-host">
      {#if flowState.screen === 'idle'}
        <IdleScreen
          lang={flowState.lang}
          queue={flowState.status?.queue}
          onStartVi={() => emit({ type: 'start', lang: 'vi' })}
          onStartEn={() => emit({ type: 'start', lang: 'en' })}
        />
      {:else if flowState.screen === 'package' && flowState.repeatEntry}
        <RepeatCodeScreen
          lang={flowState.lang}
          entry={flowState.repeatEntry}
          percentOff={flowState.catalog?.repeatPercentOff ?? 0}
          onDigit={(d) => emit({ type: 'repeatDigit', d })}
          onDelete={() => emit({ type: 'repeatDelete' })}
          onClear={() => emit({ type: 'repeatClear' })}
          onBack={() => emit({ type: 'repeatClose' })}
          onToggleLang={toggleLang}
        />
      {:else if flowState.screen === 'package'}
        <PackageScreen
          lang={flowState.lang}
          packages={flowState.catalog?.packages ?? []}
          selectedPackageId={flowState.selectedPackageId}
          people={flowState.people}
          showPeopleHint={false}
          repeatPercentOff={flowState.catalog?.repeatPercentOff ?? 0}
          repeatOffer={flowState.repeatOffer}
          onOpenRepeat={() => emit({ type: 'repeatOpen' })}
          onSelectPackage={(id) => emit({ type: 'selectPackage', packageId: id })}
          onSelectPeople={(n) => emit({ type: 'selectPeople', n })}
          onNext={() => emit({ type: 'continue' })}
          onBack={() => emit({ type: 'back' })}
          onToggleLang={toggleLang}
        />
      {:else if flowState.screen === 'info'}
        <InfoScreen
          lang={flowState.lang}
          phoneDigits={flowState.phoneDigits}
          consent={flowState.zaloConsent}
          showInvalid={infoShowInvalid}
          onDigit={(d) => emit({ type: 'phoneDigit', d })}
          onDelete={() => emit({ type: 'phoneDelete' })}
          onClear={() => emit({ type: 'phoneClear' })}
          onToggleConsent={() => emit({ type: 'toggleConsent' })}
          onNext={() => emit({ type: 'continue' })}
          onSkip={() => emit({ type: 'skipZalo' })}
          onBack={() => emit({ type: 'back' })}
          onToggleLang={toggleLang}
        />
      {:else if flowState.screen === 'payment'}
        <PaymentScreen
          lang={flowState.lang}
          phase={paymentPhase}
          order={flowState.order}
          pkg={selectedPkg}
          {qrCountdownText}
          {qrExpiredReturnSecLeft}
          showMockQrLabel={mockMode}
          {showInfoStep}
          onRetryCreate={() => emit({ type: 'retryCreate' })}
          onPayCash={() => emit({ type: 'payCash' })}
          onRenew={() => emit({ type: 'renewQr' })}
          onChangePackage={() => emit({ type: 'changePackage' })}
          onToStart={() => emit({ type: 'toIdle' })}
          onToggleLang={toggleLang}
        />
      {:else if flowState.screen === 'done' && flowState.order}
        <DoneScreen
          lang={flowState.lang}
          order={flowState.order}
          {doneReturnSecLeft}
          onDone={() => emit({ type: 'done' })}
        />
      {:else if flowState.screen === 'cash' && flowState.order}
        <CashScreen
          lang={flowState.lang}
          order={flowState.order}
          {cashReturnSecLeft}
          onDone={() => emit({ type: 'done' })}
        />
      {:else if flowState.screen === 'counter' && flowState.order && flowState.counterReason}
        <CounterScreen
          lang={flowState.lang}
          order={flowState.order}
          reason={flowState.counterReason}
          {counterReturnSecLeft}
          onDone={() => emit({ type: 'done' })}
        />
      {:else if flowState.screen === 'paused'}
        <PausedScreen
          lang={flowState.lang}
          reason={flowState.pausedReason ?? 'hub'}
          orderCode={flowState.order?.code ?? null}
        />
      {/if}
      </div>

      {#if flowState.idleWarning && (flowState.screen === 'package' || flowState.screen === 'info')}
        <IdleWarning
          lang={flowState.lang}
          {warnSecondsLeft}
          onStay={() => emit({ type: 'stillHere' })}
        />
      {/if}

      {#if mockMode}
        <MockBanner lang={flowState.lang} {scenarioName} />
      {/if}
    </div>
    {#if buildUsesMock}
      <MockPanel visible={panel} />
    {/if}
  </div>
{/if}