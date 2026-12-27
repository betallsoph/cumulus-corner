<script lang="ts">
  import { MOCK_BANNER_TEXT } from "./MockBanner.svelte";
  import { loadPrintApi, loadStaffApi } from "../index.ts";
  import type { PrintMockPanel } from "./print-mock.ts";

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
    | "addAddonPrint"
    | "addAddonDigital"
    | "addReshoot"
    | "addUnmatchedPayment"
    | "lockBooth"
    | "setInternet"
    | "setUploader"
    | "setPhotosWaiting"
    | "setBoothBusy";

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

  function runPrint(act: (panel: PrintMockPanel) => void) {
    void loadPrintApi().then(() => {
      const mock = (window as unknown as { __printMock?: PrintMockPanel }).__printMock;
      if (mock) act(mock);
    });
  }

  const checklistButtons: [text: string, fn: MockFn][] = [
    ["Checklist: internet bật/tắt", "setInternet"],
    ["Checklist: phần gửi ảnh bật/tắt", "setUploader"],
    ["Checklist: ảnh chờ gửi, gửi xong", "setPhotosWaiting"],
    ["Checklist: khách vào, ra buồng", "setBoothBusy"],
  ];

  const printButtons: [text: string, act: (panel: PrintMockPanel) => void][] = [
    ["Máy in: thêm lệnh in", (p) => p.addJob()],
    ["Máy in: hết giấy", (p) => p.setProblem("paper_empty")],
    ["Máy in: kẹt giấy", (p) => p.setProblem("paper_jam")],
    ["Máy in: nắp mở", (p) => p.setProblem("cover_open")],
    ["Máy in: hết mực", (p) => p.setProblem("ink_empty")],
    ["Máy in: mất kết nối", (p) => p.setProblem("printer_offline")],
    ["Máy in: in lâu quá", (p) => p.setProblem("too_slow")],
    ["Máy in: lỗi lạ", (p) => p.setProblem("unknown")],
    ["Máy in: chạy lại bình thường", (p) => p.setProblem("")],
    ["Phần in bật/tắt", (p) => p.toggleService()],
  ];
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
      onclick={() => run("addAddonPrint")}
    >
      Khách mua in thêm
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("addAddonDigital")}
    >
      Khách mua ảnh số
    </button>
    <button
      type="button"
      class="roomio-button-white w-full mb-1"
      onclick={() => run("addReshoot")}
    >
      Khách chụp lại 3 tấm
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
    {#each checklistButtons as [text, fn] (fn)}
      <button type="button" class="roomio-button-white w-full mb-1" onclick={() => run(fn)}>
        {text}
      </button>
    {/each}
    {#each printButtons as [text, act] (text)}
      <button
        type="button"
        class="roomio-button-white w-full mb-1"
        onclick={() => runPrint(act)}
      >
        {text}
      </button>
    {/each}
  </aside>
{/if}