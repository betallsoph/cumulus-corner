import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type {
  Checklist,
  ChecklistCheck,
  ChecklistItem,
  ChecklistReason,
  ChecklistsToday,
} from "../../src/api/types.ts";
import {
  canUndo,
  checklistNotice,
  itemHelp,
  itemLabel,
  itemName,
  itemsLeft,
  itemText,
  skipBannerText,
} from "../../src/checklists.ts";
import { copy } from "../../src/copy.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const { $defs } = JSON.parse(
  fs.readFileSync(path.join(root, "shared-contracts/schemas/staff.schema.json"), "utf8"),
) as { $defs: Record<string, { enum: string[] }> };
const CHECKS = $defs.ChecklistCheck!.enum as ChecklistCheck[];
const REASONS = $defs.ChecklistReason!.enum as ChecklistReason[];
const STAFF_WORK = ["test_print", "test_shot", "clean_booth", "switch_off"];

const item = (over: Partial<ChecklistItem> = {}): ChecklistItem => ({
  key: "database",
  check: "database",
  subject: null,
  by: "machine",
  state: "ok",
  reason: null,
  count: null,
  at: null,
  skip: null,
  mark: null,
  ...over,
});
const listOf = (...items: ChecklistItem[]): Checklist => ({
  kind: "opening",
  day: "2026-12-25",
  checkedAt: "2026-12-25T08:40:00+07:00",
  items,
  ready: false,
  finishedAt: null,
  finishedBy: null,
});

describe("the notice on the board", () => {
  const nobody = { finishedAt: null, finishedBy: null };
  const today: ChecklistsToday = {
    day: "2026-12-25",
    opensAt: "2026-12-25T09:00:00+07:00",
    closingDueAt: "2026-12-25T20:45:00+07:00",
    closesAt: "2026-12-25T21:00:00+07:00",
    opening: nobody,
    closing: nobody,
  };
  const at = (time: string) => new Date(`2026-12-25T${time}+07:00`).getTime();
  const lan = (time: string) => ({ finishedAt: `2026-12-25T${time}+07:00`, finishedBy: "Lan" });

  it("asks for the opening list until it is done, and for the closing list from its time on", () => {
    expect(checklistNotice(today, at("07:00:00"))).toEqual({
      text: "Chưa làm checklist mở cửa hôm nay. Tiệm mở cửa lúc 09:00.",
      due: "opening",
    });
    expect(checklistNotice(today, at("20:44:59")).due).toBe("opening");
    expect(checklistNotice(today, at("20:45:00"))).toEqual({
      text: "Đến giờ làm checklist đóng cửa. Tiệm đóng cửa lúc 21:00.",
      due: "closing",
    });
  });

  it("is quiet once a list is done, and says who did it", () => {
    const opened = { ...today, opening: lan("08:50:00") };
    expect(checklistNotice(opened, at("12:00:00"))).toEqual({
      text: "Checklist mở cửa đã xong lúc 08:50, Lan xác nhận.",
      due: null,
    });
    expect(checklistNotice(opened, at("20:50:00")).due).toBe("closing");
    const closed = { ...opened, closing: lan("21:05:00") };
    expect(checklistNotice(closed, at("21:10:00"))).toEqual({
      text: "Checklist đóng cửa đã xong lúc 21:05, Lan xác nhận.",
      due: null,
    });
  });
});

describe("words of an item", () => {
  const plain = (text: string, what: string) => {
    expect(text.length, what).toBeGreaterThan(3);
    expect(text, what).not.toMatch(/undefined|null|NaN|function|=>|\{/);
  };

  it("exist for every check of the contract, on both lists", () => {
    for (const check of CHECKS) {
      for (const kind of ["opening", "closing"] as const) {
        plain(itemName(kind, { check, subject: "1" }) + "    ", check);
      }
      const by = STAFF_WORK.includes(check) ? "person" : "machine";
      const at = "2026-12-25T08:40:00+07:00";
      const fine = item({ check, by, state: by === "person" ? "todo" : "ok", count: 7, at });
      plain(itemText(fine), check);
    }
    expect(itemName("opening", { check: "photos_sent", subject: null })).not.toBe(
      itemName("closing", { check: "photos_sent", subject: null }),
    );
  });

  it("exist for every reason, and never fall back to the words for no answer", () => {
    const at = "2026-12-25T20:40:00+07:00";
    const silent: string[] = Object.values(copy.checklistNoAnswer);
    for (const reason of REASONS) {
      if (["no_answer", "not_connected", "never_used"].includes(reason)) continue;
      const text = itemText(item({ state: "problem", reason, count: 3, at }));
      plain(text, reason);
      expect(silent, reason).not.toContain(text);
    }
    for (const check of CHECKS) plain(itemText(item({ check, state: "problem", reason: "no_answer" })), check);
    for (const check of ["cloud", "photos_sent", "bank", "printer", "prints_waiting"] as const) {
      const text = itemText(item({ check, state: "off", reason: "not_connected" }));
      plain(text, check);
      expect(silent, check).not.toContain(text);
    }
    expect(itemText(item({ check: "bank", state: "off", reason: "never_used" }))).toBe(
      copy.checklistOff.bank_never_used,
    );
  });

  it("tell waiting photos from photos that cannot leave", () => {
    const photos = item({ check: "photos_sent", reason: "photos_waiting", count: 3 });
    expect(itemText({ ...photos, state: "waiting" })).toContain("tự xanh");
    expect(itemText({ ...photos, state: "problem" })).toContain("không liên lạc được với cloud");
  });

  it("never show a part that is not connected, or was skipped, as green", () => {
    const off = item({ check: "bank", state: "off", reason: "not_connected" });
    expect(itemLabel(off)).toEqual({ text: copy.checklistState.off, tone: "label-ended" });
    const mark = { at: "2026-12-25T21:05:00+07:00", staffName: "Lan", note: "Mất mạng" };
    const skipped = item({ check: "photos_sent", state: "skipped", skip: "tomorrow", mark });
    expect(itemLabel(skipped)).toEqual({ text: "Để sáng mai", tone: "label-ended" });
    expect(itemText(skipped)).toBe("Lan bấm lúc 21:05. Ghi chú: Mất mạng");
  });
});

describe("what staff can do about an item", () => {
  it("opens the shift and paper dialogs that already exist", () => {
    const drawer = (reason: ChecklistReason) => itemHelp(item({ state: "problem", reason }));
    expect(drawer("shift_not_open")).toBe("open-shift");
    expect(drawer("shift_not_counted")).toBe("open-shift");
    expect(drawer("shift_left_open")).toBe("close-shift");
    expect(drawer("shift_still_open")).toBe("close-shift");
    const paper = item({ key: "printer:may:1", check: "printer", state: "problem", reason: "paper_low" });
    expect(itemHelp(paper)).toEqual({ paperFor: "may:1" });
    expect(itemHelp({ ...paper, state: "skipped" })).toBeNull();
  });

  it("takes back a tick or a skip, but not what passes along with the internet", () => {
    const mark = { at: "2026-12-25T08:41:00+07:00", staffName: "Lan", note: null };
    const internet = item({ key: "internet", check: "internet", state: "skipped", skip: "cash_only", mark });
    const cloud = item({ key: "cloud", check: "cloud", state: "skipped", skip: "send_later", mark });
    const own = { ...cloud, mark: { ...mark, at: "2026-12-25T08:39:00+07:00" } };
    const ticked = item({ check: "test_shot", by: "person", mark: { ...mark, staffName: null } });
    const list = listOf(internet, cloud, ticked);
    expect([internet, cloud, own, ticked, item()].map((i) => canUndo(i, list))).toEqual([
      true,
      false,
      true,
      true,
      false,
    ]);
    expect(canUndo(ticked, { ...list, finishedAt: mark.at })).toBe(false);
  });

  it("counts only what holds the list up", () => {
    const states = ["ok", "waiting", "problem", "todo", "off", "skipped"] as const;
    expect(itemsLeft(listOf(...states.map((state) => item({ state }))))).toBe(3);
  });
});

it("the banner names who skipped which item", () => {
  const text = skipBannerText({
    id: "a1",
    shopCode: "DL01",
    type: "checklist_skip",
    checklist: "closing",
    check: "photos_sent",
    subject: null,
    reason: "tomorrow",
    staffName: "Lan",
    note: null,
    recipients: ["Shop Owner (sample)"],
    createdAt: "2026-12-25T21:05:00+07:00",
  });
  expect(text).toBe(
    "Checklist đóng cửa: Lan bấm Để sáng mai ở mục Ảnh hôm nay lên cloud, đã báo quản lý khu vực và chủ tiệm",
  );
});
