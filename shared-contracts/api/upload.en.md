Vietnamese version: [`upload.md`](upload.md). The two versions match section by section; whenever one changes, change the other in the same commit.

# API contract between the upload page and the cloud backend

The backend is **not implemented yet**; behavior today is defined in `web/customer-portal/upload/src/scripts/api.ts` (`httpApi`, `mockApi`, `mapError`).

Swagger for the same app-server routes: `shared-contracts/api/upload.openapi.yaml`. Data types have a single source in `shared-contracts/schemas/upload.schema.json`; the OpenAPI file references those schemas, and contract tests keep routes in `upload.md` and the OpenAPI file in sync.

## General

- Base URL from `PUBLIC_UPLOAD_API` at build time, e.g. `https://api.example.com/upload`. Empty means the page uses in-browser mock data (`mockApi`).
- JSON request and response bodies; times as ISO 8601 with time zone.
- The page maps HTTP failures to `ApiError` kinds: `invalid` (404), `expired` / `closed` (410 body), `tooLarge` (413), `tooMany` (429), `network` (other status or fetch failure).

## Data types

```ts
type SessionStatus = "open" | "expired" | "closed";

interface UploadSession {
  boothNumber: number;
  expiresAt: string; // ISO 8601
  maxFiles: number; // total images allowed in the session
  uploaded: number; // images already uploaded before this visit
  maxBytes: number; // max size per image after client resize
  status: SessionStatus;
}

interface FileSlot {
  fileId: string;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
}

// POST .../files body
interface CreateFileRequest {
  contentType: string;
  bytes: number;
}

// 410 response body (any call that uses mapError)
interface Gone410Body {
  status: "expired" | "closed";
}

// POST .../complete 200 body
interface CompleteFileResponse {
  ok: true;
}
```

## Routes

| Call | Sends | Returns |
|---|---|---|
| `GET {API}/upload-sessions/{token}` | | 200 `UploadSession`. 404 token not found. E2E fake server may also return 410 `Gone410Body` (page treats like create-file 410) |
| `POST {API}/upload-sessions/{token}/files` | `CreateFileRequest` | 200 `FileSlot`. 410 `Gone410Body`. 413 image too large. 429 max file count |
| `PUT {FileSlot.uploadUrl}` | JPEG file bytes (direct to storage, not via app server) | Storage success 2xx; page uses `XMLHttpRequest` with `FileSlot.headers` and upload progress |
| `POST {API}/upload-sessions/{token}/files/{fileId}/complete` | | 200 `CompleteFileResponse`; booth is notified of a new image |

## Mock tokens (`?t=` when `PUBLIC_UPLOAD_API` is unset)

| Code | Behavior |
|---|---|
| `demo` | Open session, 10 minutes left, up to 3 files, booth 1 |
| `soon` | Session expires 25s after load; `createFile` after that throws `expired` |
| `flaky` | First storage upload fails once, then succeeds on retry |
| `offline` | Every storage upload fails; user sees Retry |
| `expired` | `getSession` returns `status: "expired"` |
| `closed` | `getSession` returns `status: "closed"` |
| `invalid` | Empty or unknown token → `invalid` |

E2E tests with a routed fake API also use tokens `toolarge` (413 on create), `toomany` (429), and arbitrary tokens for happy-path storage PUT tests.