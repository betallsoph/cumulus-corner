# Steps: Printing the photos

This file lists the steps of building `print-worker` and connecting it. Claude wrote the code on 25/12, so the boxes below are ticked; they stay here so that whoever goes on knows what was done, in which order, and how it was checked.

- Plan (what and why): [`13-in-anh.en.md`](13-in-anh.en.md). Where the two files differ, the plan wins.
- Vietnamese version: [`13-in-anh-implement.md`](13-in-anh-implement.md) and [`13-in-anh.md`](13-in-anh.md). The two versions match section by section; whenever one changes, change the other in the same commit.
- How to run it, settings, where the code is: `services/core-services/print-worker/README.en.md`.

---

## Rules for whoever changes this later

1. Never weaken the rule "a sheet is sent again only when it is certain that the picture never reached the print queue". When nobody can know, staff decide.
2. The row in `print.sheets` is saved before CUPS hears of a sheet, and the CUPS job number before the picture goes out. Keep this order.
3. Tests count the sheets that came out, not only the answers.
4. A migration that already ran is never changed; add a new file.
5. To change how the booth or the board talks to this program, change the contract first: both languages, the OpenAPI file and the schema.
6. Tests never touch the computer's own CUPS. They start a private one in a temporary folder.

## Stage 1. Contract

- [x] `shared-contracts/api/print.md`, `print.openapi.yaml`, `schemas/print.schema.json`.

## Stage 2. Talking to the printer

- [x] `internal/ipp`: the six questions the program needs, over HTTP or the local socket of CUPS, without calling `lp`.
- [x] `internal/fakeprinter` and `cmd/fake-printer`: a printer that can run out of paper, jam, vanish, be slow, or cut the line.

## Stage 3. The queue

- [x] `internal/pictures`: checks the picture and forces it onto the disk before the job is saved.
- [x] `internal/queue/migrations/0001_init.sql`: jobs, sheets, printers.
- [x] `internal/queue`: one worker per printer, printers taking turns, paper count, deleting old pictures.
- [x] `internal/api`: the routes and the live channel.

## Stage 4. Checks

- [x] The program is killed at random moments while it prints; every sheet comes out once or waits for staff.
- [x] The same rules against a real CUPS, including a CUPS that forgets its jobs.
- [x] The `print-worker` job in `.github/workflows/checks.yml`.

## Stage 5. Connecting the rest

- [x] Gateway: `/api/print/` and `/api/media/`, each with its own size limit.
- [x] `api-gateway/scripts/dev-up.sh` with `PRINT=fake`.
- [x] Staff board: printers, stuck jobs, today's prints (plan 06, section 12).
- [x] Booth app: sends the finished sheet with an id made once (plan 08).

## How to check

```bash
export TEST_DATABASE_URL=postgres://...
cd services/core-services/print-worker && go vet ./... && go test -race ./...
cd api-gateway && go vet ./... && go test -race ./...
```

## Before the shop prints for real

- [ ] The PO buys the L8050 and answers the questions in section 12 of the plan.
- [ ] Go through section 11 of the plan with the real printer, and write the answers into the README.
- [ ] Put the right names for paper, quality and borderless printing into the settings.
- [x] Make `print-worker` start with the Mac mini: [`15-cai-tiem-len-mot-may.en.md`](15-cai-tiem-len-mot-may.en.md). Not installed on the real Mac yet.
