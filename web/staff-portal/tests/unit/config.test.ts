import { describe, expect, it } from "vitest";
import {
  addonWaitingWarnMin,
  checklistCheckSec,
  checklistsRefreshSec,
  mockDeviceOfflineSec,
  noteMaxLength,
  pollWhileDisconnectedSec,
  reconnectBackoffSec,
  streamSilenceSec,
  waitingWarnMin,
} from "../../src/config.ts";

describe("config", () => {
  it("exports plan section 11 timing values", () => {
    expect(pollWhileDisconnectedSec).toBe(5);
    expect(streamSilenceSec).toBe(35);
    expect(reconnectBackoffSec).toEqual([1, 2, 5, 10]);
    expect(mockDeviceOfflineSec).toBe(15);
    expect(waitingWarnMin).toBe(5);
    expect(addonWaitingWarnMin).toBe(30);
    expect(noteMaxLength).toBe(200);
    expect([checklistCheckSec, checklistsRefreshSec]).toEqual([5, 60]);
  });
});