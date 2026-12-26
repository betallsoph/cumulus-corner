# Steps: Opening and closing checklists on the staff board

This file records the steps for the two checklists. Claude wrote the code on 25/12, so the boxes below are ticked; they stay here so whoever continues knows what was done, in which order, and how it is checked.

- Plan (what and why): [`16-checklist-mo-dong-cua.en.md`](16-checklist-mo-dong-cua.en.md). If the two files disagree, follow the plan.
- Vietnamese version: [`16-checklist-mo-dong-cua-implement.md`](16-checklist-mo-dong-cua-implement.md) and [`16-checklist-mo-dong-cua.md`](16-checklist-mo-dong-cua.md). The two versions match section by section; whenever one changes, change the other in the same commit.
- How to run it, settings, where the code is: `services/core-services/payment/README.en.md`, `services/media-offload-services/cloud-uploader/README.en.md` and `web/staff-portal/README.en.md`.

---

## Rules for an agent who continues

1. Never show green for something that was not checked. A part the shop does not have is `off`, a service that does not answer is `problem`.
2. No fixed number of booths, printers or iPads. The list is always built from the settings and from what the services answer.
3. Every item has a time limit, also a question to the database. A service that hangs may only turn its own item red.
4. A check only looks. No item may make a QR code, print, touch money or change the data of another service.
5. The server sends codes, the staff board owns the words. A new `reason` needs a sentence that says what staff have to do.
6. Every skip has the name of who pressed and goes into the list of notices for the manager.
7. A migration that has run is never edited; add a new file.
8. Adding or changing an item starts in the contract, in both languages, the OpenAPI file and the schema. Then the real service, the fake server and the board's demo data change together.

## Stage 1. Contracts

- [x] `shared-contracts/api/staff.en.md` section 8.5, `staff.openapi.yaml`, `schemas/staff.schema.json`: the `checklists` calls, the `checklists` message, and the notice type `checklist_skip` in `GET /alerts`.
- [x] `shared-contracts/api/media.en.md`, `media.openapi.yaml`, `schemas/media.schema.json`: `GET /shop/outbox`.

## Stage 2. The photo uploader

- [x] `src/outbox.ts`: visits not sent, failed, still being received, and the newest visit each booth has completed. `?before=` lets the morning ask only about yesterday's photos.
- [x] `src/cloud.ts`: tries whether the cloud answers, and remembers when it last did.
- [x] An older visit that arrives late does not hide a newer one.

## Stage 3. The payment service

- [x] `migrations/0005_checklists.sql`: the tables `checklist_runs` and `checklist_items`, and room for a skipped item in the table of drawer differences.
- [x] `src/settings.ts`: the groups `checklists` and `services`. A service set to `null` is one the shop does not have.
- [x] `src/checks.ts`: every item the machine checks, all at once, each with a time limit.
- [x] `src/checklists.ts`: joins them with the tasks of staff; tick, skip, finish, restart.
- [x] `src/alerts.ts`: one place for drawer differences and skipped items.
- [x] `src/providers/`: each payment provider can be asked for a sign of life without changing anything.

## Stage 4. The fake payment server

- [x] `api-gateway/devtools/fakepay/store_checklists.go`: the same contract, with the setting `checklists.silent` to try red items.
- [x] The contract test of the payment service also runs against the fake server (`npm run test:fake`).

## Stage 5. The staff board

- [x] `src/api/types.ts`, `src/api/client.ts`: types and calls.
- [x] `src/checklists.ts`: which code becomes which sentence, which item has which button. `src/copy.ts` holds the words.
- [x] `src/state/checklist.svelte.ts`: asks again while open. An old answer that arrives late does not overwrite a newer press.
- [x] `ChecklistBar.svelte`, `ChecklistDialog.svelte`, `SkipItemDialog.svelte`; the red banner also shows skipped items.
- [x] Demo data `src/api/mock/checklist-store.ts`, opened with `?checklist=` and `ok`, `offline`, `services-down`, `low-disk`, `big-shop`, `opened`, `closing`, `closing-busy`.

## Stage 6. The whole shop together

- [x] `api-gateway/scripts/dev-up.sh`: new `MEDIA=fake`, which runs the photo uploader with a fake cloud.
- [x] One whole day: open, sell a ticket, shoot, print, send the photos, close the shift, close the shop. Stop and start each service and watch its item turn red, then green.

## How to check

```bash
export TEST_DATABASE_URL=postgres://...
cd services/core-services/payment && npm run check
cd services/media-offload-services/cloud-uploader && npm run check
cd api-gateway && gofmt -l . && go vet ./... && go test -race ./...
cd web/staff-portal && npm run check && npm run e2e -- --trace off
```

## Left before staff use it

- [ ] The PO answers the questions in section 12 of the plan, first of all whether to lock ticket sales, and the real opening times.
- [ ] On the shop's machine: point `checklists.diskPath` at the disk with the photos, name the iPads and booths, and set the addresses of the print service and the photo uploader in `services`.
- [ ] Go through both lists with a real printer, iPad and cloud. Pull the network cable, open the printer, close the booth app, and see whether each item says the right thing.
- [ ] The booth app reports how it is doing, so "Customers in the booth" no longer has to be worked out, and the camera gets an item.
- [ ] Once something receives new backgrounds and new app versions, add those two items.
- [ ] Send the notices to the real area manager, on the same way as drawer differences.
