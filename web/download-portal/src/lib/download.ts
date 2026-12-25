// Customer download page: session states, gallery, unlock payment, save/share.
import {
  DownloadApiError,
  getDownloadSession,
  getDownloadUnlockStatus,
  readDownloadApiBase,
  startDownloadUnlock,
} from "#lib/api";
import { readDownloadApiErrorKind } from "#lib/api-error";
import { readDownloadSessionCodeFromPathname } from "#lib/download-session-code";
import { createSaveController, type SaveController } from "#lib/download-save";
import { sortDownloadFiles } from "#lib/file-order";
import { formatDownloadDate, formatVnd } from "#lib/format";
import { t, type Key, type Lang } from "#lib/i18n";
import { resolveDownloadLang, toggleDownloadLang } from "#lib/lang";
import { installDocumentTapFeedback } from "#lib/document-tap-feedback";
import type { DownloadFile, DownloadSession, UnlockPayment } from "#lib/types";

type Screen =
  | "loading"
  | "processing"
  | "ready"
  | "locked"
  | "expired"
  | "not-found"
  | "too-many"
  | "network";

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let saveUi: SaveController;

const state = {
  lang: "vi" as Lang,
  screen: "loading" as Screen,
  session: null as DownloadSession | null,
  loadGen: 0,
  fullFile: null as DownloadFile | null,
  paymentOpen: false,
  payment: null as UnlockPayment | null,
  paymentStatus: null as "pending" | "paid" | "expired" | null,
  unlockBusy: false,
  /** The server said that nothing can be bought here. */
  unlockClosed: false,
  copiedKey: null as string | null,
  processingTimer: null as ReturnType<typeof setInterval> | null,
  unlockTimer: null as ReturnType<typeof setInterval> | null,
};

function tr(key: Key, vars: Record<string, string | number> = {}) {
  return t(state.lang, key, vars);
}

function code() {
  return readDownloadSessionCodeFromPathname();
}

function showScreen(screen: Screen) {
  state.screen = screen;
  for (const id of [
    "view-loading",
    "view-processing",
    "view-ready",
    "view-locked",
    "view-expired",
    "view-not-found",
    "view-too-many",
    "view-network",
  ]) {
    const node = document.getElementById(id);
    if (node) node.hidden = !id.endsWith(screen);
  }
}

function applyStaticText() {
  document.documentElement.lang = state.lang;
  document.title = tr("pageTitle");
  document.querySelectorAll<HTMLElement>("[data-t]").forEach((node) => {
    const key = node.dataset.t as Key;
    if (key === "unlock" || node.id === "overlay-save") return;
    node.textContent = tr(key);
  });
  el("lang").textContent = tr("switchLang");
  saveUi?.setLang(state.lang);
}

function setMockNote() {
  const note = el("mock-note");
  note.hidden = Boolean(readDownloadApiBase());
}

function renderReadyMeta() {
  const s = state.session;
  if (!s) return;
  el("ready-shot").textContent = tr("readyShotDate", { date: formatDownloadDate(s.shotAt) });
  el("ready-expires").textContent = tr("readyKeepUntil", {
    date: formatDownloadDate(s.expiresAt),
  });
}

function renderExpiredBody() {
  const s = state.session;
  if (!s) return;
  el("expired-body").textContent = tr("expiredBody", { date: formatDownloadDate(s.expiresAt) });
}

function renderLockedBanner() {
  const banner = el("locked-banner");
  const s = state.session;
  if (s?.status !== "locked") {
    banner.hidden = true;
    return;
  }
  banner.hidden = false;
  banner.textContent =
    s.unlock && !state.unlockClosed
      ? tr("lockedBanner", { amount: formatVnd(s.unlock.amount, state.lang) })
      : tr("unlockClosed");
}

function renderGrid() {
  const files = state.session ? sortDownloadFiles(state.session.files) : [];
  for (const ulId of ["grid", "grid-locked"]) {
    const ul = document.getElementById(ulId) as HTMLUListElement | null;
    if (!ul) continue;
    ul.replaceChildren();
    for (const file of files) {
    const li = document.createElement("li");
    li.className = "grid-item";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "thumb-btn roomio-card";
    btn.addEventListener("click", () => openFullView(file));
    const thumb = document.createElement("div");
    thumb.className = "thumb";
    const img = document.createElement("img");
    img.src = file.thumbUrl;
    img.alt = "";
    img.width = file.width;
    img.height = file.height;
    img.loading = "lazy";
    thumb.appendChild(img);
    if (file.kind === "video" || file.kind === "gif") {
      const label = document.createElement("span");
      label.className = "thumb-label";
      label.textContent = file.kind === "video" ? "Video" : "GIF";
      thumb.appendChild(label);
    }
    btn.appendChild(thumb);
    li.appendChild(btn);
    ul.appendChild(li);
    }
  }
}

function renderDownloadAll() {
  const link = el<HTMLAnchorElement>("download-all");
  const zip = state.session?.zip;
  if (!zip || state.screen !== "ready") {
    link.hidden = true;
    return;
  }
  link.hidden = false;
  link.href = zip.url;
  link.textContent = tr("downloadAll");
}

function renderUnlockBtn() {
  const btn = el<HTMLButtonElement>("unlock-btn");
  btn.disabled = state.unlockBusy;
  const amount = state.session?.unlock?.amount;
  btn.hidden = amount == null || state.unlockClosed;
  if (amount == null) return;
  btn.textContent = tr("unlock", { amount: formatVnd(amount, state.lang) });
}

function openFullView(file: DownloadFile) {
  state.fullFile = file;
  const overlay = el("overlay");
  overlay.hidden = false;
  const media = el("overlay-media");
  media.replaceChildren();
  let mediaEl: HTMLElement;
  // Until the customer buys, a video is only a watermarked picture of it.
  if (file.contentType.startsWith("video/")) {
    const video = document.createElement("video");
    video.src = file.url;
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    mediaEl = video;
  } else {
    const img = document.createElement("img");
    img.src = file.url;
    img.alt = "";
    img.width = file.width;
    img.height = file.height;
    mediaEl = img;
  }
  media.appendChild(mediaEl);
  saveUi.open(file, state.lang, state.screen === "ready");
}

function closeFullView() {
  state.fullFile = null;
  saveUi.close();
  el("overlay").hidden = true;
}

function renderPaymentSheet() {
  const open = state.paymentOpen && state.payment;
  el("sheet-backdrop").hidden = !open;
  el("payment-sheet").hidden = !open;
  if (!open || !state.payment) return;
  const p = state.payment;
  el<HTMLImageElement>("pay-qr").src = p.qrImageUrl;
  el("pay-bank").textContent = p.bank.bankName;
  el("pay-acct").textContent = p.bank.accountNumber;
  el("pay-name").textContent = p.bank.accountName;
  el("pay-amount").textContent = formatVnd(p.amount, state.lang);
  el("pay-note").textContent = p.bank.transferNote;
  el("pay-wait").hidden = state.paymentStatus !== "pending";
  el("pay-expired").hidden = state.paymentStatus !== "expired";
  el("pay-restart").hidden = state.paymentStatus !== "expired";
  document.querySelectorAll<HTMLButtonElement>(".copy-btn").forEach((btn) => {
    const k = btn.dataset.copyKey ?? "";
    btn.textContent = state.copiedKey === k ? tr("copied") : tr("copy");
  });
}

function wireCopyButtons() {
  document.querySelectorAll<HTMLButtonElement>(".copy-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.copyTarget;
      if (!target) return;
      void copyField(btn.dataset.copyKey ?? "", el(target).textContent ?? "");
    });
  });
}

async function loadSession(): Promise<DownloadSession | null> {
  const c = code();
  if (!c) {
    showScreen("not-found");
    state.session = null;
    return null;
  }
  const gen = ++state.loadGen;
  if (!state.session) showScreen("loading");
  try {
    const data = await getDownloadSession(c);
    if (gen !== state.loadGen) return data;
    state.session = data;
    state.lang = resolveDownloadLang(data.lang);
    applyStaticText();
    if (data.status === "processing") showScreen("processing");
    else if (data.status === "ready") showScreen("ready");
    else if (data.status === "locked") showScreen("locked");
    else if (data.status === "expired") showScreen("expired");
    else showScreen("network");
    if (state.fullFile) {
      const refreshed = data.files.find((f) => f.id === state.fullFile!.id);
      state.fullFile = refreshed ?? null;
      if (!state.fullFile) closeFullView();
    }
    renderReadyMeta();
    renderExpiredBody();
    renderLockedBanner();
    renderGrid();
    renderDownloadAll();
    renderUnlockBtn();
    syncTimers();
    return data;
  } catch (e) {
    if (gen !== state.loadGen) return null;
    state.session = null;
    const kind = readDownloadApiErrorKind(e);
    if (kind === "not-found") showScreen("not-found");
    else if (kind === "too-many") showScreen("too-many");
    else showScreen("network");
    syncTimers();
    return null;
  }
}

async function fetchFileBlob(file: DownloadFile): Promise<Blob> {
  const url = state.session?.files.find((f) => f.id === file.id)?.url ?? file.url;
  let res = await fetch(url, { cache: "no-store" });
  if (res.status === 403) {
    const next = await loadSession();
    const retryUrl = next?.files.find((f) => f.id === file.id)?.url ?? url;
    res = await fetch(retryUrl, { cache: "no-store" });
  }
  if (!res.ok) throw new DownloadApiError("network", `HTTP ${res.status}`);
  return res.blob();
}

async function openUnlockSheet() {
  const c = code();
  if (!c || state.unlockBusy) return;
  state.unlockBusy = true;
  renderUnlockBtn();
  try {
    state.payment = await startDownloadUnlock(c);
    state.paymentStatus = "pending";
    state.paymentOpen = true;
    renderPaymentSheet();
    syncTimers();
  } catch (e) {
    const kind = readDownloadApiErrorKind(e);
    if (kind === "too-many") showScreen("too-many");
    else if (kind === "unavailable") {
      state.unlockClosed = true;
      renderLockedBanner();
    } else if (kind !== "conflict") showScreen("network");
  } finally {
    state.unlockBusy = false;
    renderUnlockBtn();
  }
}

async function pollUnlockOnce() {
  const c = code();
  if (!c || !state.payment || state.paymentStatus !== "pending") return;
  try {
    const st = await getDownloadUnlockStatus(c, state.payment.paymentId);
    if (st.status === "paid") {
      state.paymentStatus = "paid";
      state.paymentOpen = false;
      state.payment = null;
      renderPaymentSheet();
      syncTimers();
      await loadSession();
    } else if (st.status === "expired") {
      state.paymentStatus = "expired";
      renderPaymentSheet();
    }
  } catch {
    // keep polling on transient errors
  }
}

async function copyField(key: string, text: string) {
  try {
    await navigator.clipboard.writeText(text);
    state.copiedKey = key;
    renderPaymentSheet();
    setTimeout(() => {
      if (state.copiedKey === key) {
        state.copiedKey = null;
        renderPaymentSheet();
      }
    }, 2000);
  } catch {
    // ignore
  }
}

function closePayment() {
  state.paymentOpen = false;
  renderPaymentSheet();
  syncTimers();
}

function syncTimers() {
  if (state.processingTimer) {
    clearInterval(state.processingTimer);
    state.processingTimer = null;
  }
  if (state.unlockTimer) {
    clearInterval(state.unlockTimer);
    state.unlockTimer = null;
  }
  if (state.screen === "processing" && !document.hidden) {
    state.processingTimer = setInterval(() => {
      if (!document.hidden) void loadSession();
    }, 10_000);
  }
  if (state.paymentOpen && state.paymentStatus === "pending" && !document.hidden) {
    void pollUnlockOnce();
    state.unlockTimer = setInterval(() => {
      if (!document.hidden) void pollUnlockOnce();
    }, 3000);
  }
}

function onLangToggle() {
  state.lang = toggleDownloadLang(state.lang);
  applyStaticText();
  renderReadyMeta();
  renderExpiredBody();
  renderLockedBanner();
  renderDownloadAll();
  renderUnlockBtn();
  renderPaymentSheet();
}

export function startDownloadPage() {
  installDocumentTapFeedback();

  const saveBtn = el<HTMLButtonElement>("overlay-save");
  const saveMessageEl = document.createElement("p");
  saveMessageEl.id = "overlay-save-msg";
  saveMessageEl.className = "overlay-save-msg roomio-card";
  saveMessageEl.hidden = true;
  saveBtn.insertAdjacentElement("afterend", saveMessageEl);
  saveUi = createSaveController(fetchFileBlob, { saveBtn, messageEl: saveMessageEl });

  state.lang = resolveDownloadLang(null);
  applyStaticText();
  setMockNote();
  showScreen("loading");

  saveBtn.addEventListener("click", () => saveUi.handleSaveClick());
  el("lang").addEventListener("click", onLangToggle);
  el("retry").addEventListener("click", () => void loadSession());
  el("unlock-btn").addEventListener("click", () => void openUnlockSheet());
  el("overlay-close").addEventListener("click", closeFullView);
  el("sheet-close").addEventListener("click", closePayment);
  el("sheet-backdrop").addEventListener("click", closePayment);
  el("pay-restart").addEventListener("click", () => void openUnlockSheet());
  wireCopyButtons();

  document.addEventListener("visibilitychange", () => {
    // Back from another app or from the counter: the photos may be open by now.
    if (!document.hidden && (state.screen === "processing" || state.screen === "locked")) void loadSession();
    syncTimers();
  });

  void loadSession();
}