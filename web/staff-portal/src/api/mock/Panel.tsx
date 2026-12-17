import { MOCK_BANNER_TEXT } from "./MockBanner.tsx";
import { loadStaffApi } from "../index.ts";

function panelEnabled(): boolean {
  if (typeof location === "undefined") return false;
  return new URLSearchParams(location.search).get("panel") === "1";
}

export function MockPanel() {
  if (!panelEnabled()) return null;

  const run = (fn: "addPaidOrder" | "addCashOrder" | "setBankOnline" | "setStreamUp") => {
    void loadStaffApi().then(() => {
      const mock = (window as unknown as { __staffMock?: Record<string, () => void> })
        .__staffMock;
      mock?.[fn]?.();
    });
  };

  return (
    <aside
      className="fixed right-0 top-0 bottom-0 w-64 bg-gray-50 border-l p-3 overflow-auto text-sm z-40"
      data-testid="mock-panel"
    >
      <p className="font-medium mb-2">{MOCK_BANNER_TEXT}</p>
      <button type="button" className="roomio-button-white w-full mb-1" onClick={() => run("addPaidOrder")}>
        Thêm đơn đã trả
      </button>
      <button type="button" className="roomio-button-white w-full mb-1" onClick={() => run("addCashOrder")}>
        Thêm đơn tiền mặt
      </button>
      <button type="button" className="roomio-button-white w-full mb-1" onClick={() => run("setBankOnline")}>
        Ngân hàng bật/tắt
      </button>
      <button type="button" className="roomio-button-white w-full mb-1" onClick={() => run("setStreamUp")}>
        Kênh bật/tắt
      </button>
    </aside>
  );
}