// Tunable numbers for the ticket page. PO edits here.

/** docx 13.2: 60–90 seconds, TBD */
export const idleTimeoutSec = 75;

/** proposed, TBD */
export const idleWarnSec = 15;

/** docx 13.2: about 30 seconds */
export const doneReturnSec = 30;

/** proposed, TBD */
export const cashReturnSec = 30;

/** proposed, TBD */
export const counterReturnSec = 45;

/** proposed, TBD */
export const qrExpiredReturnSec = 60;

/** docx 13.5: e.g. every few seconds */
export const heartbeatSec = 5;

/** proposed, TBD; only when live stream is down */
export const statusPollSec = 20;

/** proposed, TBD; only when live stream is down */
export const orderPollSec = 3;

/** proposed, TBD: 3 consecutive network errors */
export const hubLostAfterFails = 3;

/** proposed, TBD */
export const hubLostOnPaymentGraceSec = 60;

/** proposed, TBD */
export const pausedRetrySec = 5;

/** proposed, TBD: reconnect if stream silent too long */
export const streamSilenceSec = 35;

/** proposed, TBD; max people per package still enabled */
export const defaultMaxPeople = 8;

/** proposed, TBD */
export const slideSec = 6;

/** proposed, TBD */
export const catalogRefreshMin = 10;