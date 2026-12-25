Vietnamese version: [`media.md`](media.md). The two versions match section by section; whenever one changes, change the other in the same commit.

Proposed version (26/12), to be decided when the shop has a cloud account and a domain

# API contract for the digital files: booth, shop server and cloud

Files take two steps. The booth hands them to the shop server, where they are safe at once. `cloud-uploader` on the shop server then sends them to the cloud, and the download page (`download.en.md`) shows them.

OpenAPI: `shared-contracts/api/media.openapi.yaml`. Data types: `shared-contracts/schemas/media.schema.json`. Errors have the same shape as the other contracts.

## 1. The code of a visit

- The booth makes one code per visit: 16 random bytes from the system's secure generator, written as base64url without padding (22 characters, `^[A-Za-z0-9_-]{22}$`).
- The same code is in the QR code on the print (`https://<host>/s/<code>`), on the shop server and in the cloud. The booth does not need the network to make it, so the print never waits.
- The code opens the customer's photos. It is never written to a log; logs use the first 4 characters only.

## 2. Booth to shop server

Base address: the gateway plus `/api/media/booth`, with `Authorization: Device <key>`. The booth number comes from the device id through the settings.

| Call | Sends | Returns |
|---|---|---|
| `PUT {API}/sessions/{code}` | `VisitInfo` | 201 or 200 `VisitState`; 409 `visit_conflict` if another booth uses the code |
| `PUT {API}/sessions/{code}/files/{name}` | the file as the body, with `Content-Type` and `Content-Length` | 201 or 200 `VisitState`; 400 `invalid_request`; 404 `visit_not_found`; 409 `visit_complete`; 413 |
| `POST {API}/sessions/{code}/complete` | `{ files: { name: string, bytes: number }[] }` | 200 `VisitState`; 409 `files_missing` when a listed file is not there or has another size |
| `GET {API}/sessions/{code}` | | 200 `VisitState`; 404 |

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

- File names: `sheet-1.png`, `photo-1.jpg`, `gif-1.gif`, `video-1.mp4`, counted from 1. Allowed types: `image/png`, `image/jpeg`, `image/gif`, `video/mp4`. At most 200 MB per file. The booth turns HEIC into JPEG first, because many phones and pages cannot open HEIC.
- Sending a file again replaces it, until `complete`. All calls can be repeated safely.
- An upgrade bought in the booth before `complete` is sent as `digitalIncluded: true` with a second `PUT {API}/sessions/{code}`.

## 3. Shop server to cloud

Base address `{CLOUD}/ingest`, with `Authorization: Shop <key>`. The shop always calls the cloud, never the other way round. The cloud keeps only a SHA-256 hash of the shop key.

| Call | Sends | Returns |
|---|---|---|
| `PUT {CLOUD}/ingest/sessions/{code}` | `CloudVisit` | 201 or 200; 409 if another shop uses the code |
| `POST {CLOUD}/ingest/sessions/{code}/uploads` | `{ files: CloudFile[] }` | 200 `{ uploads: { key: string, url: string, headers: Record<string, string>, expiresAt: string }[] }`: one upload link per object, valid for 1 hour |
| `POST {CLOUD}/ingest/sessions/{code}/ready` | | 200; 409 `files_missing` when an object is not in storage or has another size |
| `POST {CLOUD}/ingest/sessions/{code}/unlock` | | 200; the customer bought the digital copy at the shop |

```ts
interface CloudVisit {
  boothNumber: number;
  lang: "vi" | "en";
  shotAt: string;
  digitalIncluded: boolean;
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

- Objects in storage: `visits/<code>/original/<name>`, `visits/<code>/thumb/<name>.jpg`, `visits/<code>/preview/<name>.jpg`, and `visits/<code>/all.zip`. The bucket is private; everything is read through signed links.
- While a visit is locked the cloud hands out links to `preview` only, never to `original`, `thumb` or the zip.
- Photos are uploaded before large videos. The upload runs one file at a time so printing and shooting keep the network.
- The cloud deletes the files after the keep time (30 days for non-members, set on the server) and then answers `expired`.
