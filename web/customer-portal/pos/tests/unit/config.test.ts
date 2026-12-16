import { describe, expect, it } from "vitest";
import * as config from "../../src/config";

describe("config", () => {
  it("matches plan section 5", () => {
    expect(config.idleTimeoutSec).toBe(75);
    expect(config.idleWarnSec).toBe(15);
    expect(config.doneReturnSec).toBe(30);
    expect(config.cashReturnSec).toBe(30);
    expect(config.counterReturnSec).toBe(45);
    expect(config.qrExpiredReturnSec).toBe(60);
    expect(config.heartbeatSec).toBe(5);
    expect(config.statusPollSec).toBe(20);
    expect(config.orderPollSec).toBe(3);
    expect(config.hubLostAfterFails).toBe(3);
    expect(config.hubLostOnPaymentGraceSec).toBe(60);
    expect(config.pausedRetrySec).toBe(5);
    expect(config.streamSilenceSec).toBe(35);
    expect(config.defaultMaxPeople).toBe(8);
    expect(config.slideSec).toBe(6);
    expect(config.catalogRefreshMin).toBe(10);
  });
});