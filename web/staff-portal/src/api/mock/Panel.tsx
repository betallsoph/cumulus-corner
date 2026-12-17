import { MOCK_BANNER_TEXT } from "./MockBanner.tsx";
import { loadStaffApi } from "../index.ts";

function panelEnabled(): boolean {
  if (typeof location === "undefined") return false;
  return new URLSearchParams(location.search).get("panel") === "1";
}

type MockFn =
  | "addPaidOrder"
  | "addCashOrder"
  | "addLatePayment"
  | "addWrongAmount"
  | "addDuplicatePayment"
  | "setBankOnline"
  | "setStreamUp"
  | "setDeviceOffline"
  | "setDeviceOnline"
  | "setDeviceScreen"
  | "setHeartbeats";

export function MockPanel() {
  if (!panelEnabled()) return null;

  const run = (fn: MockFn, arg?: string) => {
    void loadStaffApi().then(() => {
      const mock = (window as unknown as { __staffMock?: Record<string, (...a: string[]) => void> })
        .__staffMock;
      mock?.[fn]?.(arg ?? "");
    });
  };

  const btn = (label: string, fn: MockFn) => (
    <button type="button" className="roomio-button-white w-full mb-1" onClick={() => run(fn)}>
      {label}
    </button>
  );

  return (
    <aside
      className="fixed right-0 top-0 bottom-0 w-64 bg-gray-50 border-l p-3 overflow-auto text-sm z-40"
      data-testid="mock-panel"
    >
      <p className="font-medium mb-2">{MOCK_BANNER_TEXT}</p>
      {btn("Thêm đơn đã trả", "addPaidOrder")}
      {btn("Thêm đơn tiền mặt", "addCashOrder")}
      {btn("Thêm tiền về trễ", "addLatePayment")}
      {btn("Thêm sai số tiền", "addWrongAmount")}
      {btn("Thêm chuyển trùng", "addDuplicatePayment")}
      {btn("iPad mất kết nối", "setDeviceOffline")}
      {btn("iPad kết nối lại", "setDeviceOnline")}
      <button
        type="button"
        className="roomio-button-white w-full mb-1"
        onClick={() => run("setDeviceScreen", "package")}
      >
        iPad đổi màn hình
      </button>
      {btn("Ngân hàng bật/tắt", "setBankOnline")}
      {btn("Kênh bật/tắt", "setStreamUp")}
      {btn("Dừng nhịp iPad", "setHeartbeats")}
    </aside>
  );
}