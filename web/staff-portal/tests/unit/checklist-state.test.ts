// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Checklist } from "../../src/api/types.ts";
import { checklistCheckSec } from "../../src/config.ts";
import { createChecklist } from "../../src/state/checklist.svelte.ts";

const listAt = (checkedAt: string, over: Partial<Checklist> = {}): Checklist => ({
  kind: "opening",
  day: "2026-12-25",
  checkedAt,
  items: [],
  ready: false,
  finishedAt: null,
  finishedBy: null,
  ...over,
});

const { api, ApiError } = vi.hoisted(() => ({
  api: { getChecklist: vi.fn(), tickChecklistItem: vi.fn(), finishChecklist: vi.fn(), restartChecklist: vi.fn() },
  ApiError: class extends Error {
    kind: string;
    constructor(kind: string) {
      super(kind);
      this.kind = kind;
    }
  },
}));
vi.mock("../../src/api/index.ts", () => ({ loadStaffApi: async () => api, ApiError }));

/** Lets everything that is already answered run through. */
const settle = () => vi.advanceTimersByTimeAsync(0);
const round = () => vi.advanceTimersByTimeAsync(checklistCheckSec * 1000);

describe("an open checklist", () => {
  let stop: (() => void) | undefined;
  beforeEach(() => {
    vi.useFakeTimers();
    for (const call of Object.values(api)) call.mockReset();
  });
  afterEach(() => {
    stop?.();
    vi.useRealTimers();
  });

  it("asks again after every answer until it is finished or closed", async () => {
    api.getChecklist.mockResolvedValueOnce(listAt("1")).mockResolvedValueOnce(listAt("2"));
    api.getChecklist.mockResolvedValue(listAt("3", { finishedAt: "3" }));
    const list = createChecklist("opening");
    stop = list.start();
    await settle();
    expect(list.list?.checkedAt).toBe("1");
    await round();
    expect(list.list?.checkedAt).toBe("2");
    await round();
    await round();
    await round();
    expect([list.list?.checkedAt, api.getChecklist.mock.calls.length]).toEqual(["3", 3]);

    api.restartChecklist.mockResolvedValue(listAt("4"));
    api.getChecklist.mockResolvedValue(listAt("5"));
    await list.restart();
    expect(list.list?.checkedAt).toBe("4");
    await round();
    expect(list.list?.checkedAt).toBe("5");
    stop();
    await round();
    await round();
    expect(api.getChecklist).toHaveBeenCalledTimes(4);
  });

  it("does not let an answer from before a press take that press back", async () => {
    let answer!: (list: Checklist) => void;
    api.getChecklist.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    api.getChecklist.mockResolvedValue(listAt("after"));
    api.tickChecklistItem.mockResolvedValue(listAt("ticked"));
    const list = createChecklist("opening");
    stop = list.start();
    await settle();
    await list.tick("test_shot:1", true);
    expect(list.list?.checkedAt).toBe("ticked");
    answer(listAt("old"));
    const seen: (string | undefined)[] = [];
    for (let i = 0; i < 5; i++) {
      await Promise.resolve();
      seen.push(list.list?.checkedAt);
    }
    await settle();
    expect(seen).not.toContain("old");
    expect(list.list?.checkedAt).toBe("after");
  });

  it("says when the server is away, keeps the last answer and recovers by itself", async () => {
    api.getChecklist.mockResolvedValueOnce(listAt("1")).mockRejectedValueOnce(new ApiError("network"));
    api.getChecklist.mockResolvedValue(listAt("2"));
    const list = createChecklist("opening");
    stop = list.start();
    await settle();
    await round();
    expect([list.reachable, list.list?.checkedAt]).toEqual([false, "1"]);
    await round();
    expect([list.reachable, list.list?.checkedAt]).toEqual([true, "2"]);
  });

  it("reads the list again when a press is refused, and hands the refusal on", async () => {
    api.getChecklist.mockResolvedValueOnce(listAt("1")).mockResolvedValue(listAt("2"));
    api.finishChecklist.mockRejectedValue(new ApiError("conflict"));
    const list = createChecklist("opening");
    stop = list.start();
    await settle();
    await expect(list.finish("Lan")).rejects.toMatchObject({ kind: "conflict" });
    await settle();
    expect([list.busy, list.list?.checkedAt]).toEqual([false, "2"]);
  });
});
