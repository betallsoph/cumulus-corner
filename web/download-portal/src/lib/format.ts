const VN_TZ = "Asia/Ho_Chi_Minh";

/** Calendar date in Ho Chi Minh time as `dd/mm/yyyy`. */
export function formatDownloadDate(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: VN_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(new Date(iso));
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  return `${day}/${month}/${year}`;
}

/** Whole VND amounts like `10.000d`. */
export function formatVnd(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  const body = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sign = amount < 0 ? "-" : "";
  return `${sign}${body}d`;
}