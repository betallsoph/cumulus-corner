import { useEffect, useState } from "react";

export interface MockPanelProps {
  /** Shown when URL has &panel=1 */
  visible: boolean;
}

/** PO simulation panel — button labels from plan §9 (no i18n keys yet). */
export function MockPanel({ visible }: MockPanelProps) {
  const [lastHb, setLastHb] = useState("");

  useEffect(() => {
    if (!visible) return;
    const id = window.setInterval(() => {
      const list = window.__posMock?.heartbeats?.() ?? [];
      const last = list[list.length - 1];
      setLastHb(last != null ? JSON.stringify(last) : "");
    }, 500);
    return () => window.clearInterval(id);
  }, [visible]);

  if (!visible) return null;

  const m = () => window.__posMock;

  return (
    <aside className="pos-panel-dock pos-dev-panel" aria-label="Simulation panel">
      <section className="pos-dev-panel__group">
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.pay("ok")}>
          Payment OK
        </button>
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.pay("wrong")}>
          Wrong amount
        </button>
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.pay("late-ticket")}>
          Late payment (with ticket)
        </button>
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.pay("late-no-ticket")}>
          Late payment (no ticket)
        </button>
      </section>

      <section className="pos-dev-panel__group">
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.confirmCash()}>
          Staff confirm cash
        </button>
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.staffReset()}>
          Staff reset to idle
        </button>
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.staffCancel()}>
          Staff cancel order
        </button>
      </section>

      <section className="pos-dev-panel__group">
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.bank(false)}>
          Bank offline
        </button>
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.bank(true)}>
          Bank online
        </button>
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.hub(false)}>
          Hub down
        </button>
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.hub(true)}>
          Hub up
        </button>
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.stream(false)}>
          Live stream down
        </button>
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.stream(true)}>
          Live stream up
        </button>
      </section>

      <section className="pos-dev-panel__group">
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.queue(1)}>
          Queue +1 group
        </button>
        <button type="button" className="pos-btn roomio-button bg-blue-200" onClick={() => m()?.queue(-1)}>
          Queue −1 group
        </button>
      </section>

      <p className="pos-dev-panel__label">Latest heartbeat payload from iPad</p>
      <pre className="pos-dev-panel__hb">{lastHb || "—"}</pre>
    </aside>
  );
}