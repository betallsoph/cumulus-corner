import { useEffect, useState } from "react";

/** API máy chủ giả gắn trên window (giai đoạn 4). */
export interface PosMockController {
  pay(mode: "ok" | "wrong" | "late-ticket" | "late-no-ticket"): void;
  confirmCash(): void;
  staffReset(): void;
  staffCancel(): void;
  bank(online: boolean): void;
  hub(up: boolean): void;
  stream(up: boolean): void;
  queue(delta: number): void;
  heartbeats(): unknown[];
}

declare global {
  interface Window {
    __posMock?: PosMockController;
  }
}

export interface MockPanelProps {
  /** Hiển thị khi URL có &panel=1 */
  visible: boolean;
}

/** Bảng giả lập PO — nhãn nút đúng mục 9 kế hoạch (chưa có khóa i18n). */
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
    <aside className="pos-panel-dock pos-dev-panel" aria-label="Bảng giả lập">
      <section className="pos-dev-panel__group">
        <button type="button" className="pos-btn" onClick={() => m()?.pay("ok")}>
          Tiền về đúng
        </button>
        <button type="button" className="pos-btn" onClick={() => m()?.pay("wrong")}>
          Tiền về sai số
        </button>
        <button type="button" className="pos-btn" onClick={() => m()?.pay("late-ticket")}>
          Tiền về trễ (có vé)
        </button>
        <button type="button" className="pos-btn" onClick={() => m()?.pay("late-no-ticket")}>
          Tiền về trễ (không vé)
        </button>
      </section>

      <section className="pos-dev-panel__group">
        <button type="button" className="pos-btn" onClick={() => m()?.confirmCash()}>
          Nhân viên thu tiền mặt
        </button>
        <button type="button" className="pos-btn" onClick={() => m()?.staffReset()}>
          Nhân viên đưa iPad về màn chờ
        </button>
        <button type="button" className="pos-btn" onClick={() => m()?.staffCancel()}>
          Nhân viên hủy đơn
        </button>
      </section>

      <section className="pos-dev-panel__group">
        <button type="button" className="pos-btn" onClick={() => m()?.bank(false)}>
          Ngân hàng gián đoạn
        </button>
        <button type="button" className="pos-btn" onClick={() => m()?.bank(true)}>
          Ngân hàng có lại
        </button>
        <button type="button" className="pos-btn" onClick={() => m()?.hub(false)}>
          Máy chủ mất
        </button>
        <button type="button" className="pos-btn" onClick={() => m()?.hub(true)}>
          Máy chủ có lại
        </button>
        <button type="button" className="pos-btn" onClick={() => m()?.stream(false)}>
          Kênh báo liền tay đứt
        </button>
        <button type="button" className="pos-btn" onClick={() => m()?.stream(true)}>
          Kênh báo liền tay có lại
        </button>
      </section>

      <section className="pos-dev-panel__group">
        <button type="button" className="pos-btn" onClick={() => m()?.queue(1)}>
          Hàng chờ thêm một nhóm
        </button>
        <button type="button" className="pos-btn" onClick={() => m()?.queue(-1)}>
          Hàng chờ bớt một nhóm
        </button>
      </section>

      <p className="pos-dev-panel__label">Nhịp báo trạng thái gần nhất iPad gửi lên</p>
      <pre className="pos-dev-panel__hb">{lastHb || "—"}</pre>
    </aside>
  );
}