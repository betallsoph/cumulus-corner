Vietnamese version: [`print.md`](print.md). The two versions match section by section; whenever one changes, change the other in the same commit.

Proposed version (26/12), to be decided when printing is tried on the real printer

# API contract for printing: booth, staff board and `print-worker`

Real calls go through api-gateway to `print-worker`. The booth app has already put the photos into the frame; `print-worker` receives a finished picture and only prints it.

OpenAPI: `shared-contracts/api/print.openapi.yaml`. Data types: `shared-contracts/schemas/print.schema.json`. Errors have the same shape as the other contracts (`ErrorBody` in `pos.schema.json`).

## 1. General

- Base address for the booth: the gateway plus `/api/print/booth`. For the staff board: the gateway plus `/api/print/staff`.
- Every call sends `Authorization: Device <key>`; the gateway checks it. The booth number comes from the device id through the settings of `print-worker` and is **never** sent by the booth.
- **A job is printed once.** The booth makes the job id (a UUID) before the first try and keeps it. Sending the same id again never prints again. Answers write the id in small letters.

| HTTP | `code` | When |
|---|---|---|
| 400 | `invalid_request` | Bad id, bad number of copies, or the picture is not a PNG of 1200×1800 dots |
| 403 | `unknown_booth` | The device has no booth number in the settings |
| 404 | `job_not_found` | No such job, or it belongs to another booth |
| 404 | `printer_not_found` | No such printer |
| 409 | `job_conflict` | This id was already used with another picture or another number of copies |
| 409 | `invalid_state` | The job cannot be cancelled, retried or reprinted now |
| 410 | `picture_deleted` | The picture is too old and was deleted, so it cannot be printed again |
| 413 | `request_too_large` | The picture is over the limit (20 MB) |

## 2. Data types

```ts
type PrintKind = "package" | "extra" | "reprint";
type PrintState = "waiting" | "printing" | "done" | "stuck" | "cancelled";
type PrintReason =
  | "paper_empty" | "paper_jam" | "cover_open" | "ink_empty"
  | "printer_offline" | "too_slow" | "unknown";

interface PrintJob {
  id: string;
  boothNumber: number;
  sessionId: string | null;
  kind: PrintKind;
  copies: number;
  state: PrintState;
  reason: PrintReason | null;    // only when stuck
  printerId: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  reprintOf: string | null;      // the first job, when kind is "reprint"
  note: string | null;           // why staff reprinted or cancelled; while stuck it may say what staff must check
}

interface PrinterStatus {
  id: string;
  name: string;
  state: "idle" | "printing" | "stopped" | "offline";
  reasons: PrintReason[];
  sheetsLeft: number;            // counted from the last time staff loaded paper
  trayCapacity: number;
  paperLow: boolean;
  inks: { name: string; percent: number | null }[];
  waitingJobs: number;           // one line for the whole shop, so every printer shows the same number
}
```

- `waiting`: received and saved, not yet given to a printer. `printing`: a printer has it. `stuck`: it needs staff; once staff fix the printer the same job goes on by itself and becomes `printing`, then `done`.
- `too_slow`: one sheet took longer than the limit in the settings (60 seconds). Each sheet of a job has its own 60 seconds.
- `unknown` with a `note`: nobody can know whether a sheet came out (for example the power went while it was printing). `print-worker` never prints it again by itself. Staff look at the output tray: not there, call `retry`; already there, call `cancel`.
- When no printer has been able to print for 60 seconds, waiting jobs become `stuck` too, with `printerId: null`. They go on by themselves when a printer works again.
- The L8050 may not report the paper left in the tray, so `sheetsLeft` is counted: full when staff press "loaded", minus one for each printed sheet. `paperLow` turns on at the number set in the settings (default 2 left of 20).

## 3. Booth routes

| Call | Sends | Returns |
|---|---|---|
| `PUT {API}/jobs/{id}?copies=1&kind=package&sessionId=...` | body `image/png` | 201 `PrintJob` the first time, 200 with the same job when it is sent again; 400, 403, 409, 413 |
| `GET {API}/jobs/{id}` | | 200 `PrintJob`; 404 |

- 201 is sent only after the picture and the job are safely on disk. From then on a power cut or a restart does not lose the job.
- `copies` is from 1 to 12. `kind` from a booth is `package` or `extra`. `sessionId` is optional.
- If the call fails or the network drops, the booth sends the same id again after 1, 2, 5, 10 seconds, then every 10 seconds.

## 4. Staff routes

| Call | Sends | Returns |
|---|---|---|
| `GET {API}/jobs?day=YYYY-MM-DD` | | 200 `{ jobs: PrintJob[] }`, newest first; today's list also has older jobs that are not finished |
| `POST {API}/jobs/{id}/retry` | | 200 `PrintJob`; only when `stuck`; gives the job to a printer again if the printer lost it, changes nothing if a printer still has it; 409 |
| `POST {API}/jobs/{id}/reprint` | `{ copies: number, note: string }` | 201 a new `PrintJob` with `kind: "reprint"`; 409 if the first job is not `done` or `stuck`; 410 |
| `POST {API}/jobs/{id}/cancel` | `{ note: string }` | 200 `PrintJob`; 409 if it is `done` or `cancelled` |
| `GET {API}/printers` | | 200 `{ printers: PrinterStatus[] }` |
| `POST {API}/printers/{id}/paper-loaded` | `{ sheets: number }` | 200 `PrinterStatus` |
| `GET {API}/events` | | live channel below |

- The opening and closing checklists (`staff.en.md`, section 8.5) use `GET {API}/printers` and `GET {API}/jobs`: the payment service calls `print-worker` directly on the server, with the same headers the gateway sends.
- `note` has 1 to 300 characters. `copies` is from 1 to 12. `sheets` is how many sheets are in the tray now, from 1 to `trayCapacity`.

Live channel, same rules as the staff board contract (`: ping` every 15 seconds, reconnect after 1, 2, 5, 10 seconds). When a board connects, the server first sends one `printer` event for each printer:

```
event: print_job
data: {PrintJob}

event: printer
data: {PrinterStatus}
```
