import { AwsClient } from "aws4fetch";

/**
 * The only door to the photo storage. Cloudflare R2 today. Any S3 compatible storage fits behind it by
 * changing the address and the keys, so nothing here uses a feature that only R2 has.
 */
export interface Storage {
  /** Every object under a folder, with its size. */
  list(folder: string): Promise<Map<string, number>>;
  /** A link that accepts one upload, only together with exactly these headers. */
  uploadLink(key: string, headers: Record<string, string>, seconds: number): Promise<string>;
  downloadLink(key: string, seconds: number): Promise<string>;
  remove(key: string): Promise<void>;
}

export interface S3Settings {
  /** "https://<account>.r2.cloudflarestorage.com" for R2. */
  endpoint: string;
  /** "auto" for R2. */
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export function s3Storage(settings: S3Settings): Storage {
  const { region, accessKeyId, secretAccessKey } = settings;
  const aws = new AwsClient({ accessKeyId, secretAccessKey, region, service: "s3", retries: 2 });
  const bucket = `${settings.endpoint.replace(/\/+$/, "")}/${settings.bucket}`;
  const address = (key: string) => `${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;

  const link = async (key: string, seconds: number, init: RequestInit) => {
    const url = `${address(key)}?X-Amz-Expires=${Math.floor(seconds)}`;
    return (await aws.sign(url, { ...init, aws: { signQuery: true, allHeaders: true } })).url;
  };
  const call = async (url: string, method: string) => {
    const res = await aws.fetch(url, { method });
    const body = await res.text();
    if (!res.ok) throw new Error(`storage answered ${res.status} to ${method}`);
    return body;
  };

  return {
    async list(folder) {
      const found = new Map<string, number>();
      let more = "";
      do {
        const query = new URLSearchParams({ "list-type": "2", prefix: folder });
        if (more) query.set("continuation-token", more);
        const xml = await call(`${bucket}?${query}`, "GET");
        for (const [, item] of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
          found.set(inTag(item!, "Key"), Number(inTag(item!, "Size")));
        }
        more = xml.includes("<IsTruncated>true</IsTruncated>") ? inTag(xml, "NextContinuationToken") : "";
      } while (more);
      return found;
    },
    uploadLink: (key, headers, seconds) => link(key, seconds, { method: "PUT", headers }),
    downloadLink: (key, seconds) => link(key, seconds, { method: "GET" }),
    async remove(key) {
      await call(address(key), "DELETE");
    },
  };
}

/** Object names are ours (letters, digits, "-", "/" and "."), so the XML never holds anything escaped but the token. */
function inTag(xml: string, tag: string): string {
  const text = new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xml)?.[1];
  if (text === undefined) throw new Error(`storage list without ${tag}`);
  return text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
}
