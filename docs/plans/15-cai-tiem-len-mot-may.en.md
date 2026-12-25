# Plan: The whole shop on one machine

This file is the plan for one Mac mini M4 that runs everything of the first shop: switch the Mac on and the shop runs, and every day has its backup. The steps are in [`15-cai-tiem-len-mot-may-implement.en.md`](15-cai-tiem-len-mot-may-implement.en.md). The commands for the owner are in `infrastructure/shop-mac/README.en.md`.

Vietnamese version: [`15-cai-tiem-len-mot-may.md`](15-cai-tiem-len-mot-may.md). The two versions match section by section; whenever one changes, change the other in the same commit.

- Source: `docs/cumulus-plan-context-global.docx`, section 17 (a small shop with one booth and one Mac) and the row "Cài cả tiệm lên một máy" in section 18.
- Status: written on 25/12. The whole life of a shop runs on Linux and on GitHub's Mac, with the real launchd. **It has never run on the shop's own Mac mini.** Section 15 lists what has to be checked again there.

**How to read this file**

- **Decided**: the PO decided it. An agent must not change it.
- **Proposed**: Claude suggests it, the PO has not decided. Numbers live in settings so each changes in one place.

---

## 1. What this part does

1. One command installs everything. Running it again changes nothing.
2. After switching on and logging in, the database, the four services and the booth app start by themselves. Whatever dies is started again.
3. At the end of the day everything is backed up to an outer disk. When a day was missed, it is made up for the next morning, once the Mac is on.
4. One command updates to a new version. When the new version does not run, the shop stays with the old one.
5. One command brings the data back from a backup, and one command shows the state of the whole shop.

## 2. What is decided

- **Decided** (PO): the first shop has one booth and one Mac, which runs both the booth app and the services.
- **Decided** (PO, 25/12): photos are backed up to an outer disk every evening, because there is only one machine.
- **Decided** (PO, 23/12): the bank's reports go to the cloud first and then to the shop; the shop opens no port to the internet.
- **Decided**: the print queue lives in PostgreSQL, there is no Redis.
- **Decided**: PostgreSQL 16, Go and Node.js, as the services are written.

## 3. Not in this part, and why

| Not done | Why |
|---|---|
| Installing on the shop's real Mac | There is none here. Section 15 is the list for that day |
| A warning on the staff board when a backup fails | The staff board has no place for it yet. The result is already in `state/backup.json`; for now `./shop check` shows it |
| The booth app deleting old photos by itself | Belongs to the app, still open in plan 08. The state check counts the old ones and reminds |
| A backup to the cloud | Customers' photos in one more place abroad is a question for a lawyer (docx 10.2). An outer disk is enough to begin with |
| Bank reports from the cloud | The gateway in the cloud does not exist yet (plan 11). Until then the payment service asks payOS and SePay itself every 30 seconds |
| Two machines or more | The first shop has one. With a server of its own, section 4.4 of the docx applies |

## 4. What it runs with

**Why no Docker here.** The docx (3.6, 4.4) plans Docker for the bigger server later, when every booth has its own Mac. The first machine is different: Docker on a Mac is a Linux virtual machine. It holds on to memory the booth app needs, and it cannot reach a printer on USB. The services did not change for this, so they can still go into Docker later.

| Choice | Why |
|---|---|
| **launchd**, what macOS itself starts programs with | It is there, it starts a dead program again, and nothing has to be installed |
| **LaunchAgents** (run after login), not LaunchDaemons (run from the start of the Mac) | The booth app needs a screen, so somebody has to log in anyway, and before that the shop cannot do anything. In return no administrator rights are needed to install, every file belongs to one account, and no program of the shop ever runs as root |
| **PostgreSQL 16 and Node 22 from Homebrew** | See the table below |
| Our own programs | come complete in the release; nothing is taken from the internet while installing |

Where to get PostgreSQL, read on 25/12/2026:

| Source | Remark |
|---|---|
| **Homebrew, `postgresql@16`** (chosen) | Has 16.16 ready made for macOS 27, one command, and one command for fixes. It stands apart and does not start by itself. Homebrew will mark it as old from 09/11/2028, when PostgreSQL 16 gets its last fixes, and remove it a year later |
| The installer of EDB | PostgreSQL's page lists version 16 only for macOS 11 and 12 |
| Postgres.app | An app with a window that starts the database itself, which gets in the way of launchd |

- The shop has its own database folder and starts the database itself. Do not run `brew services start postgresql@16`.
- Run `brew upgrade` only when the shop is closed. Afterwards `./shop stop`, `./shop start`, `./shop check`.
- **Node 22** stays in Homebrew until 30/10/2027. Before that day the whole repo has to move to a newer one, not only this part.
- `ffmpeg` is optional. Without it, videos on the download page have no preview picture.

## 5. What is where, and whose

Everything is in one folder, `~/cumulus-shop`, which only the account that runs the shop can open.

| Place | What | Written by | When it is lost |
|---|---|---|---|
| `shop.json` | what differs from shop to shop: name, bank account, printers, closing time | the owner | is in the backup |
| `secrets/` | database password, bank keys, cloud key, device keys, links to the pages | the installer; the owner fills in bank and cloud keys | is in the backup |
| `releases/<version>/` | the programs of one version. The running one also has `config/`, made by the installer from `shop.json` | the installer | install again |
| `current` | link to the running version | the installer | install again |
| `bin/cumulus-backup` | small program that starts the backup, so macOS can give it a permission | the installer, only once | install again, then give the permission again |
| `data/postgres` | the database | PostgreSQL | **comes back from the backup** |
| `data/media` | photos the booths handed over, waiting for the cloud or already there | the service that sends photos to the cloud | **comes back from the backup** |
| `data/print-pictures` | pictures waiting for the printer, 48 hours | the print service | prints not yet made go to the staff; nothing is ever printed again by itself |
| `data/shift-dumps` | a copy of the database after every closed shift | the payment service | no harm |
| `logs/`, `run/`, `state/` | logs, inner connections, the last backup | the programs | no harm |
| `backup/` | the backup while there is no outer disk | the backup | |

Only two places are outside that folder: `~/Library/LaunchAgents` (seven small files that tell macOS what to start) and `~/Library/Containers/com.theCumulusBrand.CumulusCorner` (photos and settings of the booth app, where macOS makes the app keep them).

**Keys.** The installer makes the database password and the booth's key itself, long and random, in files only that account can read. It never shows a key on the screen, never writes one into a log, and never replaces one that exists. A link that opens the staff board is a key as well, so the command only names the file that holds the link.

## 6. The order of starting, and what happens before the database is there

launchd starts everything at about the same time and has no way to say "wait for that one first". Apple's advice is that a program waits by itself for what it needs. That is what happens here:

1. Every service is started through a small file, `run.sh`. It asks the database once a second and starts the real service when there is an answer.
2. The gateway needs no database, so it is up at once. While a service is not there yet, the pages show that they are waiting.
3. The booth app keeps asking the services until they answer.

So no order is wrong. When the database stops during the day, the services connect again, or launchd starts them again.

## 7. Crashes and power cuts

- **A service dies**: launchd starts it again at once. When it dies right after every start, launchd waits 10 seconds in between, so the Mac does not run hot.
- **The booth app crashes**: it opens again. When staff quit it on purpose it stays closed, so the Mac can be used for something else.
- **Shutting down normally**: macOS tells the programs first; the database writes everything to the disk and stops.
- **Power cut**: the database is told to write straight to the disk (`fsync_writethrough`), because on macOS the usual way may leave the last writes in the disk's own memory, where a power cut loses them. An order that was shown as paid is still there. A print that was just being made is for the staff to decide, as in plan 13.
- **After a power cut** a file may be left that says the database is running. The number in it may belong to another program by now, and the database would refuse to start. `run.sh` checks: when the number is not a PostgreSQL, the file goes.
- **When the power is back** the Mac starts by itself if `autorestart` is on. Whether it goes straight into the shop or asks for a password is section 11.
- A battery backup (UPS) is still a good idea: it gives the Mac time to shut down properly, and saves the shoot that is going on.

## 8. Updating and going back

Every version is complete in one folder with the date in its name. Changing the version means changing the link `current`, one single step, so even a power cut at that moment leaves nothing half done.

1. Unpack the new version and run `./shop install` in it.
2. It makes a backup first. Without a backup there is no update.
3. It stops the old version, changes the link, starts the new one, and waits until the gateway answers with the new version number and all three services behind it are "up", for 90 seconds at most.
4. If that fails it puts everything back: link, settings, keys. The shop goes on with the old version, and the command says why.

- `./shop rollback` does the same in the other direction. The Mac keeps the running version, the one before, and one more old one.
- **Going back does not take the data back.** Orders sold since the update stay. For that, changes in the database must stay readable for the old version: only add, do not delete yet, the "two steps" rule of docx 4.10. An agent who writes a migration has to keep this rule.
- Update only when the shop is closed. It stands still for about half a minute.
- Changing `shop.json` or adding a bank key goes the same way. When a key is incomplete and the payment service does not start, the shop goes back to the old keys.

## 9. Logs

- One file per service in `logs/`. Above 20 MB it is moved to a file `.old`, which replaces the old `.old`. All together they never take more than about 300 MB.
- This happens every minute together with the backup, and needs no administrator rights as macOS's own `newsyslog` does.
- The database log does not hold the text of statements, because ticket codes and phone numbers are in them.

## 10. Backup and restore (proposed details)

**When.** Every minute the Mac asks itself "is it time". It is time when one of four things is true:

- closing time has passed and there is no backup since. When the Mac was switched off early last night, it is made up for this morning;
- a shift was just closed;
- the outer disk was just plugged in again while the newest backup is still inside the Mac;
- there is no backup at all.

A fixed hour at night does not work: when the Mac is off at that time, launchd drops that run and does not make up for it.

**What**

| What | How | Kept for |
|---|---|---|
| Database | written to a file, then **read back** into a scratch database where every table is counted. What cannot be read back does not count as a backup | 14 days, and always the newest three |
| `shop.json` and `secrets/` | copied as they are | with the database |
| Photos and prints of the booth app | only what is new | **30 days from the shot** |
| Originals of the part that goes to the cloud | only what is new. Not the small pictures and the archive, which can be made again | **30 days from the shot** |
| Pictures waiting for the printer, logs, programs | not backed up | |

**Customers' photos must leave the backup.** Photos are copied with the time of the shot, so they go by their own age, whichever backup they are in. When a visit was deleted in the shop but is still on the outer disk, the outer disk deletes it the same evening. A restore does not bring back photos that are too old either. The 30 days come from plans 08 and 14; the docx (1.6) leaves the number open, see section 16.

**Where.** On an outer disk called `CumulusBackup`:

```
CumulusBackup/cumulus-DL01/
  nights/2026-12-26_21-30-05/   database.dump, settings/, backup.json
  photos/booth/<visit>/         photos and prints of the booth app
  photos/media/<visit>/         originals of the part that goes to the cloud
```

- Without the outer disk the copy goes to `~/cumulus-shop/backup` for the time being, and `./shop check` reports `LỖI` until the disk is plugged in. A copy on the same disk as the original helps after a mistake, not when the Mac breaks or is stolen.
- The outer disk holds the shop's keys and customers' photos, so it needs a password (APFS Encrypted). Whoever holds the disk without the password can read nothing.
- A disk that is always plugged in is easy, but a thief or water takes both. Best are two disks, changed every week, one of them at home. Photos on the disk at home do not delete themselves when their time is over, only when it is plugged in next, so do not leave it for long.
- Size: one booth with 20 visits a day, 100 to 150 MB each, is 60 to 90 GB in 30 days, and the photos are in both places, so twice that. **An outer disk of 1 TB** is comfortable.
- A backup in the making is called `.part` and gets its real name only when it is whole. Pulling the disk out in the middle does not harm the older ones.

**Restore.** `./shop restore latest`:

1. Checks that the file is what was written, loads it into a database beside the running one, and counts every table again. The shop is still running.
2. Stops the services, brings back missing photos, swaps the names of the two databases, starts again, waits until everything answers.
3. When any step fails, everything is put back. The old database is put aside for 14 days, not deleted.
4. Then a new backup is made at once.

- **A new Mac**: `./shop install --from <backup on the outer disk>`, then `./shop restore latest`. The iPad at the door and the staff board keep their links, as long as the new Mac has the same name on the network.
- **The database is suddenly empty** (folder deleted, installed from scratch): the automatic backup sees that this is another database and stops with an error, instead of copying the empty one over it.
- The most that can be lost is what happened since the last backup, that is one shift. Money can be checked against the bank statement.

**The backup that was already in the payment service** (a copy of the database after every closed shift) stays on purpose. It writes to `data/shift-dumps`, and a new file there is the sign "a shift was closed" for the full backup. Alone it is not enough: it is on the same disk, has no photos and no keys, and nobody reads it back.

## 11. FileVault and automatic login

These two settings do not go together: **with FileVault on, macOS turns automatic login off**. This is about security, so only the owner may change it; the commands here only read and remind.

| | FileVault on, a password at the start | FileVault off, automatic login |
|---|---|---|
| Every morning | type the password once, then everything starts by itself | press the power button, done |
| Power cut during the day | somebody in the shop has to know the password | runs again by itself |
| The Mac is stolen | the thief can read nothing | switch it on and be in: customers' photos, bank keys, links to the pages |
| A stranger at the Mac | is stopped at the login screen | restarts the Mac and is in |

**Proposed: FileVault on, and one password every morning.** The Mac stands where customers walk in and out, with the faces of hundreds of people and a key that reads the bank account. The price is ten seconds every morning. Whoever opens the shop has to know the password, and FileVault's recovery key belongs at home, not in the shop.

If the PO chooses automatic login, everything works the same way. The Mac should then be locked to the desk, and the state check reminds every time.

## 12. Ports, and the shop without keys

| Port | Service | Who can call it |
|---|---|---|
| 8080 | the gateway, also serves the ticket page and the staff board | devices in the shop's network, with a device key |
| 7001 | payment | only this Mac |
| 7002 | bank reports | only this Mac. Later the cloud hands them down over a connection the shop opens itself, so it stays closed |
| 7003 | photos to the cloud | only this Mac |
| 7004 | printing | only this Mac |
| 5432 | database | only this Mac, with a password |

The state check looks at the ports itself and reports `LỖI` when one other than 8080 is open to the network. The iPad and the staff computer should be on a Wi-Fi of their own, not on the customers' one.

| Missing | What the shop still does |
|---|---|
| payOS and SePay keys | takes cash only. No transfer QR code ever pretends to be paid |
| Cloud address and cloud key | digital photos wait in the Mac, are never deleted by themselves, and go up when the key is there |
| `booth.downloadPage` | prints have no QR code |
| Printer | prints wait on the staff board |

**There is no fake bank and no fake cloud in a release.** The fake programs are left out of it, and the payment service runs with `NODE_ENV=production`, so it refuses to start when somebody turns the fake bank on. A test tries exactly this.

## 13. Numbers for now

| Where | Key | For now |
|---|---|---|
| `shop.json` | `backup.time` | 21:30 |
| | `backup.keepDays` | 14 days |
| | `backup.keepPhotoDays` | 30 days |
| | `backup.disk` | `CumulusBackup` |
| In the code | always kept | the newest 3 backups |
| | after a failed backup, try again after | 10 minutes |
| | waiting for a new version | 90 seconds |
| | size of a log file | 20 MB |
| | old versions on the Mac | the one before and one more |
| | disk almost full | less than 20 GB free |

## 14. Tests

- **On Linux**: the rules of section 10, and one round of backing up, losing everything and restoring, with a real PostgreSQL and the shop's own tables: every table counted, every file compared.
- **On GitHub's Mac, with the real launchd**: install into a temporary folder; the four services answer; only port 8080 is open to others; kill the payment service and the database, both come back; install again, nothing changes; update to a second version; go back; a broken update leaves the old version; delete the database, restore from a disk image, compare every row and every file.
- **The booth app** is opened by launchd as in the shop, shows its two windows, and opens again when it is killed.

## 15. To check again on the real Mac

GitHub cannot answer these:

1. Restart the real Mac: how long from the login until a ticket can be sold.
2. Pull the plug while selling, a few times. Are paid orders still there, does the Mac start by itself.
3. After giving `cumulus-backup` Full Disk Access: do the booth app's photos reach the backup, and does an update need the permission again.
4. Does the camera permission survive an update. This needs an app signed by one fixed Apple team.
5. Does the outer disk with a password open by itself after login.
6. Memory: are 16 GB enough while the booth app films, a print is put together, and the service makes small pictures, all at once.
7. Restore to another Mac from the real outer disk, at least once before opening.

## 16. Questions for the PO

1. **FileVault or automatic login?** Proposed: FileVault, section 11.
2. **How many days do we keep customers' photos?** 30 days for now, in the backup as well. This number becomes a promise to customers, so the PO has to decide it.
3. **While there is no cloud, how long do digital photos wait in the Mac?** The service never deletes photos that did not reach the cloud. Together with the booth app, which does not delete yet, the Mac fills by 4 to 6 GB a day; a 256 GB disk is full after a little more than a month.
4. **When does the shop close?** 21:30 for now.
5. **One or two outer disks, and where are they at night?** Proposed: two of 1 TB, one always at home.
6. **Is there a UPS for the first shop?** The docx calls it a must for the later server.

## 17. Pages read

Read on 25/12/2026.

| Page | Date of the page | What it is used for |
|---|---|---|
| Apple, [Creating Launch Daemons and Agents](https://developer.apple.com/library/archive/documentation/MacOSX/Conceptual/BPSystemStartup/Chapters/CreatinglaunchdJobs.html) | 13/09/2016, no longer updated by Apple | agents against daemons, a program waits by itself for what it needs |
| Apple, [Scheduling Timed Jobs](https://developer.apple.com/library/prerelease/content/documentation/MacOSX/Conceptual/BPSystemStartup/Chapters/ScheduledJobs.html) | 13/09/2016 | a run is dropped when the Mac is off at that time |
| Man pages [launchd.plist](https://leancrew.com/all-this/man/man5/launchd.plist.html) and [launchctl](https://keith.github.io/xcode-man-pages/launchctl.1.html) | 30/07/2019 and 01/10/2014 | `KeepAlive`, the 10 seconds in between, `bootstrap`, `bootout`; what `launchctl print` writes may change at any time |
| Apple forum, [On File System Permissions](https://developer.apple.com/forums/thread/678819) | 04/11/2025 | the permission to see data goes to a program, not to a script |
| Apple, [Set your Mac to automatically log in](https://support.apple.com/guide/mac-help/mchlp1158/mac) | version for macOS 27 | FileVault on means no automatic login |
| Apple Platform Security, [FileVault](https://support.apple.com/guide/security/sec4c6dc1b6e/web) | 28/01/2026 | without FileVault the disk is only protected by the number of the chip |
| Apple, [article 125517](https://support.apple.com/125517) | 15/06/2026 | the Mac mini of 2024 also has "Start up when power is connected" under Energy |
| Homebrew, [postgresql@16](https://formulae.brew.sh/formula/postgresql@16) and [node@22](https://formulae.brew.sh/formula/node@22) | read 25/12/2026 | versions, the days they are dropped |
| PostgreSQL, [macOS packages](https://www.postgresql.org/download/macosx/), [Shutting Down the Server](https://www.postgresql.org/docs/16/server-shutdown.html), [Reliability](https://www.postgresql.org/docs/16/wal-reliability.html) | read 25/12/2026 | where to get it, how to stop it, how it writes to the disk on macOS |
