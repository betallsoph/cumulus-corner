<script lang="ts">
  import { MOCK_BANNER_TEXT } from "./MockBanner.svelte";
  import { loadStaffApi } from "../index.ts";

  type MockFn =
    | "addPaidOrder"
    | "addCashOrder"
    | "addLatePayment"
    | "addWrongAmount"
    | "addDuplicatePayment"
    | "payTransfer"
    | "setBankOnline"
    | "setStreamUp"
    | "setDeviceOffline"
    | "setDeviceOnline"
    | "setDeviceScreen"
    | "setHeartbeats"
    | "addAddonCash"
    | "addAddonQr"
    | "addUnmatchedPayment"
    | "lockBooth";

  const panelEnabled =
    typeof location !== "undefined" &&
    new URLSearchParams(location.search).get("panel") === "1";

  function run(fn: MockFn, arg = "") {
    void loadStaffApi().then(() => {
      const mock = (
        window as unknown as { __staffMock?: Record<string, (...a: string[]) => void> }
      ).__staffMock;
      mock?.[fn]?.(arg);
    });
  }
</script>

{#if panelEnabled}
  <aside
    class="fixed right-0 top-0 bottom-0 w-64 bg-gray-50 border-l p-3 overflow-auto text-sm z-40"
    data-testid="mock-panel"
  >
    <p class="font-medium mb-2">{MOCK_BANNER_TEXT}</p>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("addPaidOrder")}
    >
      Thêm đơn đã trả
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("addCashOrder")}
    >
      Thêm đơn tiền mặt
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("addLatePayment")}
    >
      Thêm tiền về trễ
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("addWrongAmount")}
    >
      Thêm sai số tiền
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("addDuplicatePayment")}
    >
      Thêm chuyển trùng
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("payTransfer")}
    >
      Vé tay: tiền về đủ
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("payTransfer", "short")}
    >
      Vé tay: tiền về thiếu
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("setDeviceOffline")}
    >
      iPad mất kết nối
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("setDeviceOnline")}
    >
      iPad kết nối lại
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("setDeviceScreen", "package")}
    >
      iPad đổi màn hình
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("setBankOnline")}
    >
      Ngân hàng bật/tắt
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("setStreamUp")}
    >
      Kênh bật/tắt
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("setHeartbeats")}
    >
      Dừng nhịp iPad
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("addAddonCash")}
    >
      Thêm đơn mua thêm tiền mặt
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("addAddonQr")}
    >
      Thêm đơn mua thêm quét mã
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("addUnmatchedPayment")}
    >
      Thêm tiền chưa rõ đơn
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("lockBooth")}
    >
      Khóa buồng 1
    </button>
  </aside>
{/if}