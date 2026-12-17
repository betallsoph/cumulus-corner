import { useEffect, useMemo, useState, type ReactNode } from "react";
import { loadPosApi, posApiBase } from "./api/index.ts";
import { clearCurrentOrderId } from "./storage.ts";
import type { Catalog, Package, PosApi } from "./api/types.ts";
import { now as clockNow } from "./clock.ts";
import { IdleWarning } from "./components/IdleWarning.tsx";
import { MockBanner } from "./components/MockBanner.tsx";
import { idleTimeoutSec, qrExpiredReturnSec } from "./config.ts";
import { countdown } from "./format.ts";
import { useFlow } from "./flow/useFlow.ts";
import type { FlowEvent, PaymentPhase } from "./flow/flow.ts";
import type { Lang } from "./i18n.ts";
import { isValidVnMobile } from "./phone.ts";
import {
  CashScreen,
  CounterScreen,
  DoneScreen,
  IdleScreen,
  InfoScreen,
  PackageScreen,
  PausedScreen,
  PaymentScreen,
} from "./screens/index.ts";
import { MockPanel } from "./api/mock/Panel.tsx";
import { clearMockPersisted } from "./api/mock/persist.ts";
import { readDemoFromLocation } from "./api/mock/scenarios.ts";
import { kioskMainStyle, kioskShellStyle } from "./kioskLayout.ts";
import { useDocumentTapFeedback } from "./useDocumentTapFeedback.ts";

/** Same condition as src/api/index.ts so production builds omit mock. */
const buildUsesMock = !(
  import.meta.env.VITE_POS_API &&
  String(import.meta.env.VITE_POS_API).trim() !== ""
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
  if (typeof location === "undefined") return false;
  return new URLSearchParams(location.search).get("panel") === "1";
}

function PosApp({ api }: { api: PosApi }) {
  const { state, dispatch } = useFlow(api);
  const mockMode = buildUsesMock && !posApiBase();
  const panel = useMemo(
    () => buildUsesMock && panelFromUrl(),
    [],
  );
  const scenarioName = buildUsesMock ? readDemoFromLocation() : "demo";
  const now = nowMs();

  useEffect(() => {
    document.documentElement.lang = state.lang;
  }, [state.lang]);

  useEffect(() => {
    if (!mockMode) return;
    const key = "pos.activeDemo";
    try {
      const params = new URLSearchParams(
        typeof location !== "undefined" ? location.search : "",
      );
      const freshVisit = params.get("fresh") === "1";
      if (freshVisit) {
        params.delete("fresh");
        const next = `${location.pathname}${params.toString() ? `?${params}` : ""}${location.hash}`;
        history.replaceState(null, "", next);
        clearCurrentOrderId();
        clearMockPersisted();
        window.__posMock?.resetRuntime?.();
        sessionStorage.setItem(key, scenarioName);
        return;
      }
      const prev = sessionStorage.getItem(key);
      if (prev !== scenarioName) {
        sessionStorage.setItem(key, scenarioName);
        clearCurrentOrderId();
        clearMockPersisted();
      }
    } catch {
      // page still runs
    }
  }, [mockMode, scenarioName]);

  const toggleLang = () => {
    const lang: Lang = state.lang === "vi" ? "en" : "vi";
    dispatch({ type: "setLang", lang });
  };

  const emit = (event: FlowEvent) => dispatch(event);

  const selectedPkg = findPackage(
    state.catalog,
    state.selectedPackageId ?? state.order?.packageId ?? null,
  );
  const showInfoStep = selectedPkg?.digital === true;

  const warnSecondsLeft =
    idleTimeoutSec - (now - state.lastTouchAt) / 1000;

  const doneReturnSecLeft =
    state.doneReturnRemainingSec ??
    secUntil(state.doneReturnAt, now);

  const cashReturnSecLeft = secUntil(state.cashReturnAt, now);
  const counterReturnSecLeft = secUntil(state.counterReturnAt, now);

  const qrExpiredReturnSecLeft =
    state.qrExpiredIdleAt != null
      ? secUntil(state.qrExpiredIdleAt + qrExpiredReturnSec * 1000, now)
      : null;

  const bankExpiresAt = state.order?.bank?.expiresAt;
  const qrCountdownText = bankExpiresAt
    ? countdown(new Date(bankExpiresAt).getTime() - now)
    : "00:00";

  const paymentPhase: PaymentPhase = state.paymentPhase ?? "creating";

  const infoShowInvalid =
    state.phoneDigits.length >= 10 && !isValidVnMobile(state.phoneDigits);

  let screen: ReactNode = null;

  switch (state.screen) {
    case "idle":
      screen = (
        <IdleScreen
          lang={state.lang}
          queue={state.status?.queue}
          onStartVi={() => emit({ type: "start", lang: "vi" })}
          onStartEn={() => emit({ type: "start", lang: "en" })}
        />
      );
      break;
    case "package":
      screen = (
        <PackageScreen
          lang={state.lang}
          packages={state.catalog?.packages ?? []}
          selectedPackageId={state.selectedPackageId}
          people={state.people}
          showPeopleHint={false}
          onSelectPackage={(id) => emit({ type: "selectPackage", packageId: id })}
          onSelectPeople={(n) => emit({ type: "selectPeople", n })}
          onNext={() => emit({ type: "continue" })}
          onBack={() => emit({ type: "back" })}
          onToggleLang={toggleLang}
        />
      );
      break;
    case "info":
      screen = (
        <InfoScreen
          lang={state.lang}
          phoneDigits={state.phoneDigits}
          consent={state.zaloConsent}
          showInvalid={infoShowInvalid}
          onDigit={(d) => emit({ type: "phoneDigit", d })}
          onDelete={() => emit({ type: "phoneDelete" })}
          onClear={() => emit({ type: "phoneClear" })}
          onToggleConsent={() => emit({ type: "toggleConsent" })}
          onNext={() => emit({ type: "continue" })}
          onSkip={() => emit({ type: "skipZalo" })}
          onBack={() => emit({ type: "back" })}
          onToggleLang={toggleLang}
        />
      );
      break;
    case "payment":
      screen = (
        <PaymentScreen
          lang={state.lang}
          phase={paymentPhase}
          order={state.order}
          pkg={selectedPkg}
          qrCountdownText={qrCountdownText}
          qrExpiredReturnSecLeft={qrExpiredReturnSecLeft}
          showMockQrLabel={mockMode}
          showInfoStep={showInfoStep}
          onRetryCreate={() => emit({ type: "retryCreate" })}
          onPayCash={() => emit({ type: "payCash" })}
          onRenew={() => emit({ type: "renewQr" })}
          onChangePackage={() => emit({ type: "changePackage" })}
          onToStart={() => emit({ type: "toIdle" })}
          onToggleLang={toggleLang}
        />
      );
      break;
    case "done":
      if (state.order) {
        screen = (
          <DoneScreen
            lang={state.lang}
            order={state.order}
            doneReturnSecLeft={doneReturnSecLeft}
            onDone={() => emit({ type: "done" })}
          />
        );
      }
      break;
    case "cash":
      if (state.order) {
        screen = (
          <CashScreen
            lang={state.lang}
            order={state.order}
            cashReturnSecLeft={cashReturnSecLeft}
            onDone={() => emit({ type: "done" })}
          />
        );
      }
      break;
    case "counter":
      if (state.order && state.counterReason) {
        screen = (
          <CounterScreen
            lang={state.lang}
            order={state.order}
            reason={state.counterReason}
            counterReturnSecLeft={counterReturnSecLeft}
            onDone={() => emit({ type: "done" })}
          />
        );
      }
      break;
    case "paused":
      screen = (
        <PausedScreen
          lang={state.lang}
          reason={state.pausedReason ?? "hub"}
          orderCode={state.order?.code ?? null}
        />
      );
      break;
  }

  const shellClass = [
    "pos-shell",
    "roomio-grid-bg",
    panel ? "pos-shell--with-panel" : "",
    mockMode ? "pos-shell--banner" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={shellClass} style={kioskShellStyle}>
      <div className="pos-main" style={kioskMainStyle}>
        {screen}
        {state.idleWarning &&
        (state.screen === "package" || state.screen === "info") ? (
          <IdleWarning
            lang={state.lang}
            warnSecondsLeft={warnSecondsLeft}
            onStay={() => emit({ type: "stillHere" })}
          />
        ) : null}
        {mockMode ? (
          <MockBanner lang={state.lang} scenarioName={scenarioName} />
        ) : null}
      </div>
      {buildUsesMock ? <MockPanel visible={panel} /> : null}
    </div>
  );
}

/** Wire flow to screens — phase 7. */
export default function App() {
  const [api, setApi] = useState<PosApi | null>(null);

  useDocumentTapFeedback();

  useEffect(() => {
    let cancelled = false;
    void loadPosApi().then((loaded) => {
      if (!cancelled) setApi(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const blockContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };
    document.addEventListener("contextmenu", blockContextMenu);
    return () => document.removeEventListener("contextmenu", blockContextMenu);
  }, []);

  if (!api) {
    return null;
  }

  return <PosApp api={api} />;
}