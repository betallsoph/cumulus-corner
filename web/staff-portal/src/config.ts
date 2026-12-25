/** Polling while the live channel is down — proposed, not decided */
export const pollWhileDisconnectedSec = 5;

/** Silence after which the channel counts as dropped — proposed, not decided */
export const streamSilenceSec = 35;

/** Reconnect backoff for the live channel (seconds) — proposed, not decided */
export const reconnectBackoffSec = [1, 2, 5, 10] as const;

/** When the mock server marks an iPad disconnected — proposed, not decided */
export const mockDeviceOfflineSec = 15;

/** Needs-action card wait warning threshold (minutes) — proposed, not decided */
export const waitingWarnMin = 5;

/** Add-on awaiting-collection card reminder (minutes) — proposed, not decided */
export const addonWaitingWarnMin = 30;

/** Maximum note length — proposed, not decided */
export const noteMaxLength = 200;

/** An open checklist asks again this long after each answer (proposed, not decided) */
export const checklistCheckSec = 5;

/** The board may stay on overnight, so it asks again now and then which lists are due (proposed, not decided) */
export const checklistsRefreshSec = 60;

/** Maximum length of a staff name in a checklist, as in the contract */
export const staffNameMaxLength = 100;

/** hub-down scenario: hub up at mock start, then outage length — proposed, not decided */
export const mockHubUpBeforeMs = 5_000;
export const mockHubDownDurationMs = 30_000;