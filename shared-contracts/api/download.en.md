Vietnamese version: [`download.md`](download.md). The two versions match section by section; whenever one changes, change the other in the same commit.

# API contract between the download page and the cloud backend

The backend and download page are **not implemented yet**. Swagger for the same app-server routes: `shared-contracts/api/download.openapi.yaml`. Data types have a single source in `shared-contracts/schemas/download.schema.json`; the OpenAPI file references those schemas, and contract tests keep routes in `download.md` and the OpenAPI file in sync.

## General

- Base URL from `PUBLIC_DOWNLOAD_API` at build time, e.g. `https://api.example.com/download`. Empty means the page will use in-browser mock data once the portal exists.
- JSON request and response bodies; times as ISO 8601 with time zone.
- Share link shape: `https://<host>/s/<code>`. `code` is a random hard-to-guess string, at least 22 characters, base64url (`[A-Za-z0-9_-]`).
- **Every page open** (including refresh and return visits) calls `GET …/download-sessions/{code}` again so `DownloadFile.url`, `thumbUrl`, and `zip.url` are always fresh signed storage links (each valid up to about 7 days).
- The object storage bucket that serves those URLs must allow **CORS `GET`** from the download page origin so browsers can fetch previews and downloads.

## Data types

```ts
type DownloadStatus = "processing" | "ready" | "locked" | "expired";

interface DownloadSession {
  status: DownloadStatus;
  shotAt: string; // ISO 8601 with time zone
  expiresAt: string; // link closes then; server decides (about 30 days)
  boothNumber: number;
  lang: "vi" | "en" | null; // language chosen on the ticket page
  files: DownloadFile[]; // empty while processing or expired; watermarked previews when locked
  zip: { url: string; bytes: number } | null; // "Download all" archive, null unless ready
  unlock: { amount: number; currency: "VND" } | null; // only when locked; 10000 in mock
}

interface DownloadFile {
  id: string;
  kind: "print" | "photo" | "gif" | "video";
  url: string; // fresh signed storage link, valid up to 7 days
  thumbUrl: string;
  width: number;
  height: number;
  bytes: number;
  contentType: string;
  fileName: string;
}

interface UnlockPayment {
  paymentId: string;
  amount: number;
  qrImageUrl: string; // VietQR image, shown as is
  bank: {
    bankName: string;
    accountNumber: string;
    accountName: string;
    transferNote: string;
  };
  expiresAt: string;
}

interface UnlockStatus {
  status: "pending" | "paid" | "expired";
}
```

## Routes

| Call | Sends | Returns |
|---|---|---|
| `GET {API}/download-sessions/{code}` | | 200 `DownloadSession`. 404 unknown code. 429 too many tries (rate limit against guessing) |
| `POST {API}/download-sessions/{code}/unlock` | | 200 `UnlockPayment`. 404 unknown code. 409 if session is not locked. 429 too many tries |
| `GET {API}/download-sessions/{code}/unlock/{paymentId}` | | 200 `UnlockStatus`. 404 unknown code or payment. 429 too many tries |