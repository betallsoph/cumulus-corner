Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

# Print worker

The program on the shop's Mac mini that takes finished pictures from the booths and prints them. It keeps the jobs in PostgreSQL, gives them to the printers through CUPS (the print system built into macOS), counts the paper and tells the staff board when something needs a person. It answers the contract [`shared-contracts/api/print.en.md`](../../../shared-contracts/api/print.en.md).

Written in Go 1.27, one binary. Plan and reasons: [`docs/plans/13-in-anh.en.md`](../../../docs/plans/13-in-anh.en.md). It has only run against a fake printer and a real CUPS so far, never with the real Epson L8050.

## Try it without a printer

The whole shop on one machine, from the repo root (needs Go, Node and a PostgreSQL or Docker):

```bash
(cd web/customer-portal/pos && npm ci)
(cd web/staff-portal && npm ci)
PRINT=fake ./api-gateway/scripts/dev-up.sh
```

It prints the commands to send a sample picture and to jam the printer. Each printed sheet becomes a PNG file in `api-gateway/dist/printed/`.

Only the print worker and the fake printer, from this folder:

```bash
go run ./cmd/fake-printer -sample sample.png
go run ./cmd/fake-printer -listen 127.0.0.1:6310 -dir printed -paper 20 -seconds 12
DATABASE_URL=postgres://... go run ./cmd/print-worker -settings settings.json
```

In `settings.json` the printer's address is then `ipp://127.0.0.1:6310/ipp/print`.

| To try | Call |
|---|---|
| Jam, open cover, no ink, queue paused, printer gone, very slow | `curl -X POST 'http://127.0.0.1:6310/fake?fault=jam'`, or `cover`, `ink`, `paused`, `offline`, `slow` |
| Fix it | `curl -X POST 'http://127.0.0.1:6310/fake?fault='` |
| Number of sheets in the tray | `curl -X POST 'http://127.0.0.1:6310/fake?paper=20'` |
| Cut the line once | `curl -X POST 'http://127.0.0.1:6310/fake?drop=create'` right after the printer took the job, `drop=before-send` before the picture, `drop=send` after the picture |

## Set up on the shop's Mac

1. Add the printer, see the section about the driver below. Give the queue a short name such as `L8050_1`.
2. Tell CUPS to drop a sheet that fails instead of pausing the whole queue: `lpadmin -p L8050_1 -o printer-error-policy=abort-job`
3. In PostgreSQL set `wal_sync_method = fsync_writethrough`. On macOS the normal value may leave the last writes in the disk's own cache, and a power cut loses them ([PostgreSQL 17, 28.1](https://www.postgresql.org/docs/17/wal-reliability.html)). The pictures are already written this way.
4. Copy `settings.example.json`, fill in the booth's device id and the printer, then run:

```bash
go build -o print-worker ./cmd/print-worker
DATABASE_URL=postgres://... ./print-worker -settings settings.json
```

The tables are made at the first start, in a schema of their own named `print`, so the payment service can use the same database. Only one print worker can run on a database; a second one stops with an error.

The program trusts the `X-Device-Id`, `X-Device-Kind` and `X-Shop-Id` headers that the gateway stamps. Its port must never be reachable from outside the Mac.

## Settings

A misspelled key stops the program with an error.

| Key | What it is for |
|---|---|
| `listen` | Address for the gateway, `127.0.0.1:7004`. 7002 belongs to the payment service |
| `boothDevices` | Which booth number a booth device id is |
| `pictureDir` | Folder for the pictures. Not a folder that syncs to a cloud |
| `maxPictureBytes` | Biggest picture taken, 20 MB. The gateway has the same limit |
| `keepHoursAfterDone` | How long a picture stays after its job ends, for reprints: 48 hours |
| `slowLimitSeconds` | A sheet that takes longer goes to staff: 60 seconds |
| `pollSeconds` | How often each printer is asked: every second |
| `cupsSocket` | On a Mac `/private/var/run/cupsd`. macOS starts CUPS only when somebody calls and stops it again when idle, so port 631 may be closed while the socket always answers. Leave it out to use the network address of each printer |
| `printers[].address` | The queue in CUPS, `ipp://localhost:631/printers/<queue name>` |
| `printers[].trayCapacity`, `paperLowAt` | 20 sheets in the photo tray, remind staff when 2 are left |
| `printers[].options` | Sent as they are with every sheet: paper size, no margins, paper type, quality. Names of the driver's own options go here too. The right values are found on the first day with the printer |

## What happens when something goes wrong

| What happens | What the program does |
|---|---|
| Paper out, jam, open cover, no ink | The job becomes `stuck` with that reason. Staff fix the printer, the same sheet goes on by itself |
| One of two printers stops | Jobs that have not started go to the other one. The sheet inside the stopped printer stays there, because it may still come out |
| No printer works for 60 seconds | Waiting jobs become `stuck` too and go back in line by themselves |
| A sheet takes over 60 seconds | `too_slow`. It turns back to `printing` or `done` by itself if the sheet still comes out |
| The program dies while it hands over a sheet | It looks the job up in CUPS by its name before doing anything. The picture never reached CUPS: that job is cancelled and the sheet is sent again. It did reach CUPS: no second try |
| CUPS no longer knows a job that had the picture, or gave up on it, or starts it again from the beginning | Nobody can know if the sheet came out. `stuck`, reason `unknown`, and a note tells staff to look at the output tray |
| PostgreSQL is gone | Nothing new is accepted or sent. The sheet in the printer finishes and is counted later |

One thing it cannot stop: after a power cut CUPS starts an unfinished sheet again by itself, perhaps before this program runs. That sheet may come out twice; the program sees it and tells staff.

## The driver on macOS 27: what is known (looked up on 25/12/2026)

- **The L8050 most likely has no AirPrint.** Epson Korea's specification says "Apple AirPrint: not supported" ([Epson Korea](https://www.epson.co.kr/L8050)), and Epson's brochure lists LPD, port 9100 and WSD for the network but not AirPrint ([brochure](https://download.epson.com.sg/product_brochures/ink_tank_system/ESD/Epson%20EcoTank%20L8050%20L18050.pdf)). The user guide does list IPP printing for Mac OS ([user guide](https://download4.epson.biz/sec_pubs/l8050_series/useg/en/GUID-7AD64A2C-818D-4D56-974C-B2EE144B528B.htm)). So `lpadmin -m everywhere`, which asks the printer itself what it can do and needs no driver ([lpadmin](https://man7.org/linux/man-pages/man8/lpadmin.8.html)), may not work with it.
- **Plan on the Epson driver.** Epson says its drivers keep working on macOS 26 and 27 ([Epson Europe](https://www.epson.eu/en_EU/faq/KA-02107)), and for macOS 27 on Apple chips it offers L series driver 13.45 or newer ([Epson Korea](https://www.epson.co.kr/macos27-support)). That list does not name the L8050. Epson itself recommends its driver over AirPrint, because ink levels and quality choices come with it; the printer is added with "Use: Epson ... Series" ([Epson Europe](https://www.epson.eu/en_EU/faq/KA-01083)).
- **Rosetta.** macOS 27 no longer brings it along, so a driver with parts for Intel chips does nothing until `softwareupdate --install-rosetta` is run ([Macworld](https://www.macworld.com/article/3283142/if-your-old-printer-stopped-working-with-macos-27-theres-an-easy-fix.html)). Apple keeps Rosetta up to macOS 27; from macOS 28 it is only for some old games ([Apple](https://support.apple.com/en-ae/102527)). So take the newest driver, and do not build the shop on one that needs Rosetta.
- **CUPS drivers are on the way out.** CUPS calls drivers "deprecated" and wants to drop them in a later version ([lpadmin](https://man7.org/linux/man-pages/man8/lpadmin.8.html)). Do not move the shop's Mac to a new macOS before printing was tried on it.
- **Names of the options.** Epson's Mac driver uses its own names such as `EPIJ_Size`, `EPIJ_Medi` and `EPIJ_Qual` with number codes, and one user found that sending the quality with the job changed nothing while changing the queue's default did ([MacScripter](https://macscripter.net/t/epson-et-7750-cups-print-quality-syntax/76458)). `lpoptions -p L8050_1 -l` lists the names of the installed driver, `lpoptions -p L8050_1 -o <name>=<value>` sets a default.
- **Speed.** The "12 seconds" for a 4x6 is the draft quality. Epson Korea gives about 11 seconds in draft and about 25 seconds in standard quality ([Epson Korea](https://www.epson.co.kr/L8050)). Best quality takes longer still.

## Cannot be known before the printer is here

- Whether the driver installs on this Mac with macOS 27, and whether it needs Rosetta.
- Which option names and values give borderless 4x6 on photo paper, and how much of the edge the printer cuts off.
- When the driver tells CUPS "done": when the sheet lies in the output tray, or already when the data has left the Mac. The paper count, the 60 seconds and "never twice" all depend on it.
- Whether paper out, a jam and ink levels reach CUPS at all, or the queue just waits. In the worst case staff only see "too slow" after 60 seconds.
- How long one sheet really takes at the chosen quality.

The list of things to try on the first day is in section 11 of the plan.

## Where the code is

| Folder | What it does |
|---|---|
| `cmd/print-worker` | Starts the program |
| `cmd/fake-printer` | The fake printer as a program of its own |
| `internal/api` | The routes of the contract and the live channel |
| `internal/queue` | The jobs, one worker for each printer, the rules for "never twice", texts for staff. `migrations/` holds the tables: never edit a file that has run, add a new one |
| `internal/ipp` | Talks to CUPS (IPP over HTTP), without the `lp` command |
| `internal/pictures` | Checks and saves the pictures |
| `internal/settings` | Reads the settings file |
| `internal/fakeprinter`, `internal/testdb` | The fake printer, scratch databases for tests |

## Checks

```bash
go vet ./... && go test -race ./...
```

Needs a PostgreSQL 16 (`TEST_DATABASE_URL`, by default `postgres://postgres:postgres@127.0.0.1:5432/postgres`); each test makes its own scratch database and drops it. One test kills the program at random moments and counts the sheets. The tests with a real CUPS run when `cupsd` is installed; `REQUIRE_CUPS=1` makes a missing one a failure, as in GitHub Actions. They start a CUPS of their own in a temporary folder, without a network port, and never touch the one of the system. Behind it stands our fake printer, not `ippeveprinter` from CUPS: that one refuses to start on a machine without a Bonjour service, and it cannot jam.
