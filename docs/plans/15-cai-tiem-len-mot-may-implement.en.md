# Steps: The whole shop on one machine

This file lists the steps for installing, updating and backing up the Mac mini of the first shop. Claude wrote the code on 25/12, so the boxes below are ticked; they stay so the next person knows what was done, in which order, and how it was checked.

- Plan (what and why): [`15-cai-tiem-len-mot-may.en.md`](15-cai-tiem-len-mot-may.en.md). When the two files disagree, the plan wins.
- Vietnamese version: [`15-cai-tiem-len-mot-may-implement.md`](15-cai-tiem-len-mot-may-implement.md) and [`15-cai-tiem-len-mot-may.md`](15-cai-tiem-len-mot-may.md). The two versions match section by section; whenever one changes, change the other in the same commit.
- Commands, settings, what the owner does by hand: `infrastructure/shop-mac/README.en.md`.

---

## Rules for an agent who continues

1. Never show a key, a password or a link with a key on the screen, in a log or in an error. Only name the file it is in. A test searches everything that was printed.
2. Never replace a key that exists, and never delete the database. Rename the old one and put it aside.
3. The commands only read FileVault, automatic login, power and firewall settings. To change one, print the command and let the owner run it.
4. Fake programs (bank, cloud, printer, booth) must not get into a release.
5. A new service goes into `SERVICES` in `src/launchd.ts`, into `run.sh`, `renderConfig`, and with its Vietnamese name into `src/check.ts`, and listens on `127.0.0.1`.
6. A new place with data that cannot be made again goes into backup, restore and tests in the same commit.
7. Migrations only add and do not delete yet, so the version before still runs on the new database. `./shop rollback` depends on it.
8. Do not change `backup-runner/main.go` without real need. When that file changes, the owner has to give Full Disk Access again.

## Phase 1. The release

- [x] `build-release.sh`: the two pages, the four services, the booth app, the commands, packed into one file. `api-gateway/scripts/build-dist.sh` takes the version number from `VERSION`.
- [x] `backup-runner`: the small program macOS gives the permission to.

## Phase 2. Settings and keys

- [x] `src/settings.ts`: reads `shop.json`, names the setting that is wrong, makes the settings of every service and of PostgreSQL.
- [x] `src/secrets.ts`: makes passwords and device keys, the files `payment.env` and `media.env` with instructions, links to the pages.

## Phase 3. Start, stop, update

- [x] `launchd/*.plist`, `run.sh`, `src/launchd.ts`: wait for the database, stop it properly, clean up what a power cut leaves.
- [x] `src/postgres.ts`: a database folder of its own, one role for the services.
- [x] `src/install.ts`: install, update, go back, put everything back after a failure, remove versions that are too old.
- [x] `src/check.ts`: the state.

## Phase 4. Backup and restore

- [x] `src/backup.ts`: when it is time, reading the copy back, what stays and what goes, not covering up a database that is suddenly empty, trimming logs.
- [x] `src/photos.ts`: copies only new photos, photos leave by their own age.
- [x] `src/restore.ts`: restores beside the running database before the swap, and takes the settings for a new Mac.

## Phase 5. Tests

- [x] `test/*.test.ts`: the rules, and one round of backup and restore with a real PostgreSQL.
- [x] `test/whole-shop.ts`: the whole life of a shop. `test/fake-launchctl` lets it run on Linux.
- [x] `test/app-from-launchd.ts`: the booth app opened by launchd.
- [x] The jobs `shop-mac-scripts` and `shop-mac`, and one step in `booth-app`, in `.github/workflows/checks.yml`.

## How to check

```bash
export TEST_DATABASE_URL=postgres://...
cd infrastructure/shop-mac && npm ci && npm run check
for v in a b; do VERSION=$v ./build-release.sh --without-app /tmp/releases; done
node test/whole-shop.ts /tmp/releases/cumulus-shop-a.tar.gz /tmp/releases/cumulus-shop-b.tar.gz
```

Run the last line as a normal user, and not on a machine that has a real shop.

## Left before the shop opens

- [ ] The PO answers the questions in section 16 of the plan, first of all FileVault and how many days photos are kept.
- [ ] Make a release with the booth app, signed by the PO's Apple team. GitHub only builds it with a temporary signature.
- [ ] Install it on the real Mac mini as the README says, then go through the list in section 15 of the plan.
- [ ] Try a restore to another Mac from the real outer disk.
- [ ] The booth app deletes old photos by itself (plan 08).
- [ ] The staff board shows the last backup, read from `state/backup.json`.
- [ ] Before 30/10/2027: move the whole repo off Node 22.
