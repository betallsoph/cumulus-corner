// API contract between the upload page and the cloud backend (not implemented yet).
//
//   GET  {API}/upload-sessions/{token}
//        200 -> UploadSession
//        404 -> token not found
//   POST {API}/upload-sessions/{token}/files      body: { contentType, bytes }
//        200 -> FileSlot (presigned slot to upload one image to storage)
//        410 -> token expired or session ended (body: { status })
//        413 -> image too large; 429 -> max file count reached
//   PUT  {FileSlot.uploadUrl}                     body: image file (direct to storage, not via app server)
//   POST {API}/upload-sessions/{token}/files/{fileId}/complete
//        200 -> { ok: true }; booth is notified of a new image
//
// When PUBLIC_UPLOAD_API is unset, the page uses mock data (mockApi).
// Demo tokens: demo (normal), soon (expires in 25s), flaky (first upload fails then retries),
//         offline (every upload fails), expired, closed, invalid.

export type SessionStatus = "open" | "expired" | "closed";

export interface UploadSession {
  boothNumber: number;
  expiresAt: string; // ISO 8601
  maxFiles: number; // total images allowed in the session
  uploaded: number; // images already uploaded before this visit
  maxBytes: number; // max size per image after client resize
  status: SessionStatus;
}

export interface FileSlot {
  fileId: string;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
}

export class ApiError extends Error {
  constructor(public kind: "invalid" | "expired" | "closed" | "tooLarge" | "tooMany" | "network", message?: string) {
    super(message ?? kind);
  }
}

export interface UploadApi {
  readonly mock: boolean;
  getSession(token: string): Promise<UploadSession>;
  createFile(token: string, contentType: string, bytes: number): Promise<FileSlot>;
  putFile(slot: FileSlot, blob: Blob, onProgress: (sent: number) => void): Promise<void>;
  completeFile(token: string, fileId: string): Promise<void>;
}

// ---------- real API ----------

async function mapError(res: Response): Promise<ApiError> {
  if (res.status === 404) return new ApiError("invalid");
  if (res.status === 410) {
    const body = await res.json().catch(() => ({}));
    return new ApiError(body?.status === "closed" ? "closed" : "expired");
  }
  if (res.status === 413) return new ApiError("tooLarge");
  if (res.status === 429) return new ApiError("tooMany");
  return new ApiError("network", `HTTP ${res.status}`);
}

async function request(url: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  } catch {
    throw new ApiError("network");
  }
  if (!res.ok) throw await mapError(res);
  return res;
}

function xhrPut(slot: FileSlot, blob: Blob, onProgress: (sent: number) => void): Promise<void> {
  // XMLHttpRequest because fetch does not report upload progress.
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(slot.method, slot.uploadUrl);
    for (const [k, v] of Object.entries(slot.headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new ApiError("network", `HTTP ${xhr.status}`)));
    xhr.onerror = () => reject(new ApiError("network"));
    xhr.ontimeout = () => reject(new ApiError("network"));
    xhr.timeout = 120_000;
    xhr.send(blob);
  });
}

export function httpApi(base: string): UploadApi {
  const root = base.replace(/\/+$/, "");
  const enc = encodeURIComponent;
  return {
    mock: false,
    async getSession(token) {
      return (await request(`${root}/upload-sessions/${enc(token)}`)).json();
    },
    async createFile(token, contentType, bytes) {
      const res = await request(`${root}/upload-sessions/${enc(token)}/files`, {
        method: "POST",
        body: JSON.stringify({ contentType, bytes }),
      });
      return res.json();
    },
    putFile: xhrPut,
    async completeFile(token, fileId) {
      await request(`${root}/upload-sessions/${enc(token)}/files/${enc(fileId)}/complete`, { method: "POST" });
    },
  };
}

// ---------- mock data ----------

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function mockApi(): UploadApi {
  const started = Date.now();
  let flakyFailed = false;
  let uploaded = 0;
  return {
    mock: true,
    async getSession(token) {
      await wait(350);
      if (!token || token === "invalid") throw new ApiError("invalid");
      const life = token === "soon" ? 25_000 : 10 * 60_000;
      const status: SessionStatus = token === "expired" ? "expired" : token === "closed" ? "closed" : "open";
      return {
        boothNumber: 1,
        expiresAt: new Date(started + life).toISOString(),
        maxFiles: 3,
        uploaded,
        maxBytes: 15 * 1024 * 1024,
        status,
      };
    },
    async createFile(token, _contentType, bytes) {
      await wait(150);
      if (token === "soon" && Date.now() > started + 25_000) throw new ApiError("expired");
      if (bytes > 15 * 1024 * 1024) throw new ApiError("tooLarge");
      if (uploaded >= 3) throw new ApiError("tooMany");
      const fileId = `f${Math.random().toString(36).slice(2, 10)}`;
      return { fileId, uploadUrl: `mock://${token}/${fileId}`, method: "PUT", headers: { "content-type": "image/jpeg" } };
    },
    async putFile(slot, blob, onProgress) {
      const token = slot.uploadUrl.split("/")[2];
      const steps = 12;
      for (let i = 1; i <= steps; i++) {
        await wait(90);
        if (i === 6 && (token === "offline" || (token === "flaky" && !flakyFailed))) {
          flakyFailed = true;
          throw new ApiError("network");
        }
        onProgress(Math.round((blob.size * i) / steps));
      }
    },
    async completeFile() {
      await wait(120);
      uploaded += 1;
    },
  };
}