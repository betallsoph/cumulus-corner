import type {
  Checklist,
  ChecklistItem,
  ChecklistKind,
  ChecklistSkipAlert,
  ChecklistsToday,
} from "./api/types.ts";
import { copy } from "./copy.ts";
import { clockTime } from "./format.ts";

/** What the board says about the two lists right now, and which of them waits to be done. */
export function checklistNotice(
  today: ChecklistsToday,
  nowMs: number,
): { text: string; due: ChecklistKind | null } {
  const { opening, closing } = today;
  const done = (kind: ChecklistKind) => {
    const { finishedAt, finishedBy } = today[kind];
    return { text: copy.checklistDone[kind](clockTime(finishedAt!), finishedBy ?? "—"), due: null };
  };
  if (closing.finishedAt) return done("closing");
  if (nowMs >= new Date(today.closingDueAt).getTime()) {
    return { text: copy.checklistClosingDue(clockTime(today.closesAt)), due: "closing" };
  }
  if (opening.finishedAt) return done("opening");
  return { text: copy.checklistOpeningTodo(clockTime(today.opensAt)), due: "opening" };
}

type Named = Pick<ChecklistItem, "check" | "subject">;

export function itemName(kind: ChecklistKind, { check, subject }: Named): string {
  const names = copy.checklistItem;
  switch (check) {
    case "test_print":
    case "test_shot":
    case "booth_empty":
    case "clean_booth":
      return names[check](subject ?? "");
    case "photos_sent":
      return kind === "closing" ? names.photos_sent_today : names.photos_sent;
    default:
      return subject ?? names[check];
  }
}

const isDone = (i: ChecklistItem) => i.state === "ok" || i.state === "off" || i.state === "skipped";

/** How many items still hold the list up. */
export function itemsLeft(list: Checklist): number {
  return list.items.filter((i) => !isDone(i)).length;
}

export function itemLabel(i: ChecklistItem): { text: string; tone: string } {
  const words = copy.checklistState;
  switch (i.state) {
    case "ok":
      return { text: i.by === "person" ? words.done : words.ok, tone: "label-done" };
    case "skipped":
      return { text: i.skip ? copy.checklistSkipped[i.skip] : words.off, tone: "label-ended" };
    case "off":
      return { text: words.off, tone: "label-ended" };
    case "problem":
      // Counting the drawer is work that comes every day, nothing is broken.
      return i.reason?.startsWith("shift_")
        ? { text: words.todo, tone: "label-needs" }
        : { text: words.problem, tone: "label-error" };
    default:
      return { text: words[i.state], tone: "label-needs" };
  }
}

/** One plain sentence: how it stands, or what to do about it. */
export function itemText(i: ChecklistItem): string {
  if (i.state === "skipped" && i.mark) {
    return copy.checklistSkippedBy(i.mark.staffName ?? "—", clockTime(i.mark.at), i.mark.note);
  }
  if (i.by === "person") return personText(i);
  if (i.state === "ok") return okText(i);
  if (i.state === "off") return offText(i);
  return reasonText(i);
}

function personText(i: ChecklistItem): string {
  if (i.mark) return copy.checklistTicked(clockTime(i.mark.at));
  const todo: Partial<Record<string, string>> = copy.checklistTodo;
  return todo[i.check] ?? "";
}

function okText(i: ChecklistItem): string {
  const words = copy.checklistOk;
  switch (i.check) {
    case "disk":
    case "printer":
      return words[i.check](i.count ?? 0);
    case "cloud":
    case "bank":
    case "drawer_open":
    case "drawer_closed":
      return words[i.check](i.at ? clockTime(i.at) : "—");
    case "test_print":
    case "test_shot":
    case "clean_booth":
    case "switch_off":
      return "";
    default:
      return words[i.check];
  }
}

function offText(i: ChecklistItem): string {
  if (i.reason === "never_used") return copy.checklistOff.bank_never_used;
  const words: Partial<Record<string, string>> = copy.checklistOff;
  return words[i.check] ?? copy.checklistNoAnswer.other;
}

function reasonText(i: ChecklistItem): string {
  const words = copy.checklistReason;
  const count = i.count ?? 0;
  const time = i.at ? clockTime(i.at) : "—";
  switch (i.reason) {
    case "photos_waiting":
      // Red instead of waiting: the cloud cannot be reached, so waiting alone does not help.
      return i.state === "problem" ? words.photos_stopped(count) : words.photos_waiting(count);
    case "low_disk":
    case "photos_failed":
    case "paper_low":
    case "customer_buying":
    case "orders_waiting":
    case "prints_waiting":
    case "print_stuck":
      return words[i.reason](count);
    case "shift_left_open":
    case "customer_in_booth":
      return words[i.reason](time);
    case "booth_sending":
    case "printer_offline":
    case "printer_stopped":
    case "ipad_offline":
    case "shift_not_open":
    case "shift_not_counted":
    case "shift_still_open":
      return words[i.reason];
    default: {
      const silent: Partial<Record<string, string>> = copy.checklistNoAnswer;
      return silent[i.check] ?? copy.checklistNoAnswer.other;
    }
  }
}

/** The dialog that already does what this item asks for. */
export function itemHelp(
  i: ChecklistItem,
): "open-shift" | "close-shift" | { paperFor: string } | null {
  if (isDone(i)) return null;
  switch (i.reason) {
    case "shift_not_open":
    case "shift_not_counted":
      return "open-shift";
    case "shift_left_open":
    case "shift_still_open":
      return "close-shift";
    case "paper_low":
      return { paperFor: i.key.slice(i.key.indexOf(":") + 1) };
    default:
      return null;
  }
}

/** False for what passes only because the internet was skipped: that one item takes all of them back. */
export function canUndo(i: ChecklistItem, list: Checklist): boolean {
  if (!i.mark || list.finishedAt) return false;
  if (i.by === "person") return true;
  if (i.state !== "skipped") return false;
  const internet = list.items.find((x) => x.key === "internet");
  if (i.key === "internet" || internet?.state !== "skipped") return true;
  return i.mark.at !== internet.mark?.at || i.mark.staffName !== internet.mark.staffName;
}

export function skipBannerText(alert: ChecklistSkipAlert): string {
  return copy.checklistSkipBanner(
    copy.checklistTitle[alert.checklist],
    alert.staffName,
    copy.checklistSkip[alert.reason],
    itemName(alert.checklist, alert),
  );
}
