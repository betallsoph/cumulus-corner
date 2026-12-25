Vietnamese version: [`media.md`](media.md). The two versions match section by section; whenever one changes, change the other in the same commit.

Proposed version (26/12), to be decided when the shop has a cloud account and a domain

# API contract for the digital files: booth, shop server and cloud

Files take two steps. The booth hands them to the shop server, where they are safe at once. `cloud-uploader` on the shop server then sends them to the cloud, and the download page (`download.en.md`) shows them.

OpenAPI: `shared-contracts/api/media.openapi.yaml`. Data types: `shared-contracts/schemas/media.schema.json`. Errors have the same shape as the other contracts.

## 1. The code of a visit

- The booth makes one code per visit: 16 random bytes from the system's secure generator, written as base64url without padding (22 characters, `^[A-Za-z0-9_-]{22}$`).
- The same code is in the QR code on the print (`https://<host>/s/<code>`), on the shop server and in the cloud. The booth does not need the network to make it, so the print never waits.
- The code opens the customer's photos. It is never written to a log; logs use the first 4 characters only. The cloud stores only a SHA-256 hash of it.

## 2. Booth to shop server

Base address: the gateway plus `/api/media/booth`, with `Authorization: Device <key>`. The booth number comes from the device id through the settings; a booth that is not in the settings gets 403 `unknown_booth`.

| Call | Sends | Returns |
|---|---|---|
| `PUT {API}/sessions/{code}` | `VisitInfo` | 201 or 200 `VisitState`; 409 `visit_conflict` if another booth uses the code |
| `PUT {API}/sessions/{code}/files/{name}` | the file as the body, with `Content-Type` and `Content-Length` | 201 or 200 `VisitState`; 400 `invalid_request`; 404 `visit_not_found`; 409 `visit_complete`; 413 `request_too_large` |
| `POST {API}/sessions/{code}/complete` | `{ files: { name: string, bytes: number }[] }` | 200 `VisitState`; 404 `visit_not_found`; 409 `files_missing` when a listed file is not there or has another size; 409 `visit_complete` when it was completed before with another list |
| `GET {API}/sessions/{code}` | | 200 `VisitState`; 404 `visit_not_found` |

```ts
interface VisitInfo {
  sessionId: string | null;      // from the ticket, null when the booth ran without the server
  packageId: string;
  digitalIncluded: boolean;      // false: the customer sees watermarked previews until they buy
  lang: "vi" | "en";
  shotAt: string;
}
interface VisitState {
  code: string;
  state: "receiving" | "waiting_to_upload" | "uploading" | "uploaded" | "failed";
  files: { name: string; bytes: number }[];
}
```

- File names: `sheet-1.png`, `photo-1.jpg`, `gif-1.gif`, `video-1.mp4`, counted from 1. Allowed types: `image/png`, `image/jpeg`, `image/gif`, `video/mp4`. At most 200 MB per file, 60 files and 2 GB per visit. The server looks at the first bytes of the file, not only at its name. The booth turns HEIC into JPEG first, because many phones and pages cannot open HEIC.
- The booth sends the first `PUT {API}/sessions/{code}` as soon as it has the code, before printing. The shop server tells the cloud right away, so a customer who scans the print early sees "being prepared" and not "not found".
- Sending a file again replaces it, until `complete`. All calls can be repeated safely.
- Only the files in the list of `complete` reach the customer. The list has at least one file.
- A digital copy bought later is sent as `digitalIncluded: true` with another `PUT {API}/sessions/{code}`, before or after `complete`. It never goes back to `false`. After `complete` the other fields of `VisitInfo` no longer change.
- `failed` means the cloud refused this visit or a file on the shop's disk is gone, so somebody has to look at the log. The server still tries again every hour. No internet is not a failure: the visit stays in `waiting_to_upload`.

### 2.1 Questions from other services in the shop

The opening and closing checklists (`staff.en.md`, section 8.5) need to know whether all photos are in the cloud. The payment service asks `cloud-uploader` directly on the server; `{SHOP}` is `http://127.0.0.1:7003/shop`. The shop gateway does not pass this route on.

| Call | Sends | Returns |
|---|---|---|
| `GET {SHOP}/outbox?before=2026-12-26T04:00:00%2B07:00` | | 200 `MediaOutbox` |

```ts
interface MediaOutbox {
  cloud: "reachable" | "unreachable" | "not_connected";
  lastCloudAnswerAt: string | null;
  waiting: number;
  failed: number;
  receiving: number;
  booths: { boothNumber: number; sessionId: string | null; completedAt: string }[];
}
```

- `cloud`: each time it is asked, `cloud-uploader` asks the cloud one question first and waits 2 seconds at most. `not_connected` means there is no cloud address in the settings. `lastCloudAnswerAt` is the last time the cloud answered since the service started.
- `waiting`: visits a booth sent completely that are not all in the cloud yet; with `before`, only those completed before that time. `failed` is how many of them the cloud is refusing.
- `receiving`: visits of the last 24 hours that a booth is still sending.
- `booths`: of the visits each booth has sent completely, the newest one by `shotAt`. An older visit that arrives late does not take its place. A booth completes a visit when the customers reach the last screen, so this tells which ticket is done with its photos.

## 3. Shop server to cloud

Base address `{CLOUD}/ingest`, with `Authorization: Shop <key>`. The shop always calls the cloud, never the other way round. The cloud keeps only a SHA-256 hash of the shop key. A missing or wrong key gets 401 `unauthorized_shop`; too many calls get 429 `rate_limited` with `Retry-After`. A code the shop has not announced gets 404 `visit_not_found`.

| Call | Sends | Returns |
|---|---|---|
| `PUT {CLOUD}/ingest/sessions/{code}` | `CloudVisit` | 201 or 200 `CloudVisitState`; 409 `visit_conflict` if another shop uses the code |
| `POST {CLOUD}/ingest/sessions/{code}/uploads` | `{ files: CloudFile[], zip: { bytes: number } }` | 200 `{ uploads: { key: string, url: string, headers: Record<string, string>, expiresAt: string }[] }`: one upload link, valid for 1 hour, for every object that is not in storage yet in the right size; 409 `visit_ready` when the visit is already open |
| `POST {CLOUD}/ingest/sessions/{code}/ready` | | 200 `CloudVisitState`; 409 `files_missing` when an object is not in storage or has another size |
| `POST {CLOUD}/ingest/sessions/{code}/unlock` | | 200 `CloudVisitState`; the customer bought the digital copy at the shop. Works before and after `ready` |

```ts
interface CloudVisit {
  boothNumber: number;
  lang: "vi" | "en";
  shotAt: string;
  digitalIncluded: boolean;      // true opens the visit; false never closes it again
}
interface CloudVisitState {
  status: "processing" | "ready" | "locked" | "expired";   // what the customer's page shows
  expiresAt: string;
}
interface CloudFile {
  name: string;                  // as in section 2
  kind: "print" | "photo" | "gif" | "video";
  contentType: string;
  width: number;
  height: number;
  bytes: number;
  thumb: { bytes: number };      // JPEG, long side 640
  preview: { bytes: number };    // JPEG with a watermark, long side 1280, shown while locked
}
```

- Objects in storage: `visits/<id>/original/<name>`, `visits/<id>/thumb/<name>.jpg`, `visits/<id>/preview/<name>.jpg`, and `visits/<id>/all.zip`. `<id>` is a random id made by the cloud, so a list of the bucket shows no codes. The shop only uses the `key`, `url` and `headers` it is given, and sends every one of those headers. The bucket is private; everything is read through signed links.
- After a cut or a restart the shop asks for `uploads` again and gets links only for what is still missing. An empty list means everything is there.
- `thumb` and `preview` of a GIF or a video are one still picture. A file that cannot be read gets a plain card with the shop's name instead; the original is still sent.
- `zip` holds all originals, stored without compression.
- While a visit is locked the cloud hands out links to `preview` only, never to `original`, `thumb` or the zip.
- To learn whether the way to the cloud is open, the shop calls `GET {CLOUD}/ingest/sessions/check`. That is not a well-formed code, so the cloud answers 400 `invalid_request` right after it accepted the key, without touching any visit. A 401 means that the key is wrong.
- Photos are uploaded before large videos. The upload runs one file at a time so printing and shooting keep the network.
- The cloud deletes the files after the keep time (30 days for non-members, set on the server) and then answers `expired`. The time counts from `ready`, on the cloud's own clock.
