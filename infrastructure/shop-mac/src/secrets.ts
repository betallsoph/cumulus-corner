import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { mustRun, readJson, readText, run, Stop, writeFile, writeJson, type Places } from "./places.ts";
import type { Booth, ShopSettings } from "./settings.ts";

const PAYMENT_ENV = `# Khóa ngân hàng của tiệm. Mỗi dòng điền sau dấu =, không có dấu cách, rồi chạy: ./shop install
# Để trống hết thì tiệm chỉ thu tiền mặt. payOS phải đủ ba dòng, SePay phải đủ hai dòng.
# Lấy khóa ở trang quản lý của payOS và SePay. Đừng gửi khóa qua chat, đừng chụp màn hình tệp này.
PAYOS_CLIENT_ID=
PAYOS_API_KEY=
PAYOS_CHECKSUM_KEY=
SEPAY_WEBHOOK_SECRET=
SEPAY_API_TOKEN=
`;

const MEDIA_ENV = `# Địa chỉ cloud và khóa của tiệm, xem infrastructure/cloudflare/download-api/README.md. Điền xong chạy: ./shop install
# Để trống cả hai thì ảnh nằm lại trong máy chờ, tới khi điền xong mới đẩy lên.
CLOUD_URL=
CLOUD_SHOP_KEY=
`;

/** The keys that come from outside. The owner fills them in. */
export const ENV_FILES = ["payment.env", "media.env"];

/** Makes what is missing and never touches what is there. */
export function makeSecrets(places: Places): void {
  const files: [string, () => string][] = [
    ["database-password", () => randomBytes(32).toString("base64url")],
    ["payment.env", () => PAYMENT_ENV],
    ["media.env", () => MEDIA_ENV],
  ];
  for (const [name, make] of files) {
    if (!existsSync(places.secret(name))) writeFile(places.secret(name), make());
  }
}

export function databasePassword(places: Places): string {
  const text = readText(places.secret("database-password"))?.trim();
  if (!text) throw new Stop(`Thiếu ${places.secret("database-password")}. Lấy lại từ bản sao lưu.`);
  return text;
}

/** Which of the names have a value. Never returns the values. */
export function filledIn(file: string, names: string[]): string[] {
  const text = readText(file) ?? "";
  return names.filter((name) => new RegExp(`^[ \\t]*(?:export[ \\t]+)?${name}[ \\t]*=[ \\t]*["']?[^\\s"'#]`, "m").test(text));
}

/** The gateway keeps only a hash of a key, so the key itself has to be caught when it is made. */
function addDevice(gateway: string, config: string, kind: string, name: string): { id: string; key: string } {
  const out = mustRun(gateway, ["keys", "add", "--config", config, "--kind", kind, "--name", name]);
  const id = /^device (\S+) created/m.exec(out)?.[1];
  const key = /^key \(shown once\): (\S+)$/m.exec(out)?.[1];
  // The output is not repeated here: the key is in it.
  if (!id || !key) throw new Error("the gateway made a key but the answer was not understood");
  return { id, key };
}

/** A small file the gateway can start its key commands with, before the real settings are there. */
function keyConfig(places: Places, s: ShopSettings): string {
  const file = path.join(places.run, "keys.json");
  writeJson(file, {
    shopId: s.shop.code,
    deviceFile: places.secret("devices.json"),
    services: { payment: "http://127.0.0.1:7001" },
    routes: [{ prefix: "/api/payment/", upstream: "payment" }],
  });
  return file;
}

export function boothDevice(places: Places, s: ShopSettings, gateway: string): Booth {
  const file = places.secret("booth.json");
  const known = readJson<Booth>(file);
  if (known) return known;
  const { id, key } = addDevice(gateway, keyConfig(places, s), "booth", `Buồng ${s.booth.number}`);
  const booth = { deviceId: id, deviceKey: key };
  writeJson(file, booth);
  return booth;
}

const PAGES: Record<string, string> = { "staff-pc": "/staff/", "pos-ipad": "/pos/" };

export const linkFile = (places: Places, name: string) =>
  places.secret(`link-${name.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.txt`);

/** Makes a key for a page and writes the link into a file. The link opens the page for whoever has it, so it is never printed. */
export function makeLink(places: Places, s: ShopSettings, gateway: string, kind: string, name: string): string {
  const page = PAGES[kind];
  if (!page) throw new Stop(`Loại thiết bị phải là ${Object.keys(PAGES).join(" hoặc ")}`);
  const file = linkFile(places, name);
  if (existsSync(file)) throw new Stop(`Đã có ${file}. Đặt tên khác, hoặc xóa tệp đó trước.`);
  const { key } = addDevice(gateway, keyConfig(places, s), kind, name);
  const host = run("scutil", ["--get", "LocalHostName"]).out.trim();
  writeFile(file, [
    `Link của "${name}". Ai có link này là vào được, nên đừng gửi qua chat, đừng chụp màn hình.`,
    "",
    ...(host ? ["Mở trên máy khác, cùng mạng Wi-Fi của tiệm:", `http://${host}.local:8080${page}?key=${key}`, ""] : []),
    "Mở ngay trên máy này:",
    `http://localhost:8080${page}?key=${key}`,
    "",
  ].join("\n"));
  return file;
}

export const STAFF_PAGE = "Bảng nhân viên";
