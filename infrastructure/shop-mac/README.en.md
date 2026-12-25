Vietnamese version: [`README.md`](README.md). The two versions match section by section; whenever one changes, change the other in the same commit.

# The whole shop on one Mac

The commands here install everything of the shop on one Mac mini, so that switching the Mac on is enough to run the shop, and every day has its backup. Plan and reasons: [`docs/plans/15-cai-tiem-len-mot-may.en.md`](../../docs/plans/15-cai-tiem-len-mot-may.en.md).

All tests pass on Linux and on GitHub's Mac. **It has never run on the shop's own Mac mini**, with the real printer, camera and outer disk.

## The first day

In this order, with the macOS account that will be used every day, sitting in front of the Mac (coming in over ssh is not enough).

1. **Install the programs underneath.** Install Homebrew as [brew.sh](https://brew.sh) says, then open Terminal and run:

   ```bash
   brew install postgresql@16 node@22 ffmpeg
   ```

   Do not run `brew services start postgresql@16`: the shop starts its own database.
2. **Name the outer disk** `CumulusBackup`, in Disk Utility, with the format "APFS (Encrypted)". When it is plugged in the first time, type the password and choose to remember it in the keychain.
3. **Unpack the release** `cumulus-shop-<version>.tar.gz`, go into that folder in Terminal and run `./shop install`. The first time it makes the settings file `~/cumulus-shop/shop.json` with sample values and starts the shop right away.
4. **Edit `shop.json`**: name of the shop, bank account, printer, closing time. Then run `./shop install` again.
5. **Add the printer** to macOS, with the queue name that is in `shop.json` (the example has `L8050_1`), then run `lpadmin -p L8050_1 -o printer-error-policy=abort-job`.
6. **Allow what macOS asks.** Only the owner of the Mac can press these:
   - The camera for the booth app, when it opens the first time.
   - "Terminal would like to access data from other apps": allow. The installer has to write the settings into the booth app's own place.
   - The firewall asks whether `cumulus-gateway` may accept connections: allow, or the iPad at the door cannot get in.
   - System Settings, Privacy & Security, Full Disk Access: add `~/cumulus-shop/bin/cumulus-backup`. Without this step the backup has no photos of the booth app, and `./shop check` reports an error.
7. **Set the power**: `sudo pmset -a sleep 0`, `sudo pmset -a autorestart 1`. Turn off automatic macOS updates in System Settings, General, Software Update.
8. **Choose between FileVault and automatic login**, see section 11 of the plan.
9. **Make links for the other devices**: `~/cumulus-shop/shop link pos-ipad "iPad cửa"`. The link of the staff board is already made. Every link is in a file in `~/cumulus-shop/secrets`, and whoever has the link gets in.
10. **Run `~/cumulus-shop/shop check`** and follow the lines `NHẮC` (reminder) and `LỖI` (error). Then restart the Mac once to see whether everything starts by itself.

The bank and cloud keys may stay empty at first: the shop then only takes cash, and digital photos wait in the Mac. When the keys are there, put them into `~/cumulus-shop/secrets/payment.env` and `media.env` (the files say how), and run `./shop install` again. If a wrong key stops a service, the shop goes back to the old keys by itself.

## The commands

After the installation the command is `~/cumulus-shop/shop`.

| Command | Does |
|---|---|
| `./shop install` | Run in the folder of a new release: installs the first time, or updates. Run in `~/cumulus-shop`: takes over changes in `shop.json` and the keys. Does nothing when nothing changed |
| `./shop rollback` | Goes back to the version before. The data stays |
| `./shop check` | Shows the state. Ends with code 1 when there is a line `LỖI` |
| `./shop backup` | Makes a backup now |
| `./shop restore` | Lists the backups |
| `./shop restore latest` | Brings the data back from the newest backup, or from the one named from the list. The database of now is put aside, not deleted |
| `./shop install --from <folder>` | Installs on a new Mac with the settings and keys of a backup. Then run `./shop restore latest` |
| `./shop stop`, `./shop start` | Stops, starts everything |
| `./shop link <kind> <name>` | Makes a link for a new device, the kind is `pos-ipad` or `staff-pc` |

## Settings in `shop.json`

There are no keys in this file. When a name is misspelled, the installer stops and says which one.

| Setting | What for |
|---|---|
| `shop` | Code and name of the shop, first letters of the order codes |
| `booth.number` | Number of the booth on this Mac |
| `booth.downloadPage` | Start of the address in the QR code on the prints, beginning with `https://`. With `null` no QR code is printed |
| `backup.disk` | Name of the outer disk, as Finder shows it |
| `backup.time` | Closing time. After it a backup is made |
| `backup.keepDays` | How many days the backups of the database are kept. The newest three always stay |
| `backup.keepPhotoDays` | How many days customers' photos stay in the backup, counted from the shot |
| `payment`, `media`, `print` | Go to each service as they are, see its README. What the installer fills in (`boothDevices`, `backup`, `listen`...) does not belong here |
| `postgresPort` | Only to be added when another PostgreSQL on this Mac holds port 5432 |

## What is where

| Place | What |
|---|---|
| `~/cumulus-shop/shop.json` | settings of the shop |
| `~/cumulus-shop/secrets/` | database password, bank keys, cloud key, device keys, links |
| `~/cumulus-shop/releases/<version>/` | the programs, one folder per version; `current` points to the running one |
| `~/cumulus-shop/data/` | database, files on their way to the cloud, pictures waiting for the printer |
| `~/cumulus-shop/logs/` | logs, one file per service, moved to `.old` at 20 MB |
| `~/cumulus-shop/state/backup.json` | the last backup, the last one on the outer disk, the error if there is one |
| `~/Library/LaunchAgents/com.theCumulusBrand.shop.*.plist` | what macOS starts by itself after login |
| `/Volumes/CumulusBackup/cumulus-<shop code>/` | the backups: `nights/` holds the database, settings and keys of each time, `photos/` the photos |

Photos and settings of the booth app are in the place macOS keeps for the app: `~/Library/Containers/com.theCumulusBrand.CumulusCorner`.

## Making a release

On a Mac with the source code, with Go 1.27, Node 22 and Xcode:

```bash
TEAM=<Apple team id> ./infrastructure/shop-mac/build-release.sh ~/Desktop
```

`TEAM` gives the booth app the same signature every time. Without it the release still works, but macOS asks for the camera again after every update. Carry the file to the shop's Mac on a USB disk. macOS does not run files that came through a browser or AirDrop, and the installer then says what to do.

## Tests

```bash
cd infrastructure/shop-mac && npm ci
export TEST_DATABASE_URL=postgres://...   # a real PostgreSQL 16, a role that may create databases
npm run check
```

- `npm run check` runs on Linux: the rules (when a backup is due, what stays, what goes), and a round of backing up, losing everything and restoring, with the shop's real tables. Run it as a normal user; root skips one test.
- `node test/whole-shop.ts <release 1>.tar.gz <release 2>.tar.gz` goes through the whole life of a shop in a temporary folder: install, kill each service, install again, update, go back, back up, delete the database, restore. On a Mac it uses the real launchd and a disk image. On Linux `test/fake-launchctl` plays launchd.
- `node test/app-from-launchd.ts <...>/CumulusCorner.app` is for the Mac only: launchd opens the booth app, both windows are there, killed it opens again.

GitHub runs all three, in the jobs `shop-mac-scripts`, `shop-mac` and `booth-app`. Do not run the last two on a Mac that runs a real shop: they use the same job names in launchd.
