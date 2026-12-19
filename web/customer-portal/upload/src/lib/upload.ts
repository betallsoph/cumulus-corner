// Background upload page: open session, pick images, prepare, upload, error states.
import { t, type Key, type Lang } from "#lib/i18n";
import { ApiError, httpApi, mockApi, type UploadApi, type UploadSession } from "#lib/api";
import { ImageError, prepareImage } from "#lib/image";

type View = "loading" | "message" | "form" | "done";
type ItemStatus = "preparing" | "ready" | "uploading" | "sent";

interface Item {
  id: string;
  name: string;
  status: ItemStatus;
  blob?: Blob;
  thumbUrl?: string;
  el?: HTMLLIElement;
}

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let api!: UploadApi;
let token = "";

const MAX_TRIES = 3;
const LANG_KEY = "cc-upload-lang";
const TAP_TARGET = ".roomio-card,.roomio-button,.roomio-button-white";

function installTapFeedback() {
  function bounce(el: HTMLElement) {
    el.classList.remove("tap-sink", "tap-bounce");
    void el.offsetWidth;
    el.classList.add("tap-sink");
    window.setTimeout(() => {
      if (!document.body.contains(el)) return;
      el.classList.remove("tap-sink");
      void el.offsetWidth;
      el.classList.add("tap-bounce");
    }, 100);
  }
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType !== "touch") return;
      const hit =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>("button,a[href],[role='button']")
          : null;
      if (!hit?.matches(TAP_TARGET) || hit.matches(":disabled,[aria-disabled='true']")) return;
      bounce(hit);
    },
    { passive: true },
  );
  document.addEventListener(
    "animationend",
    (e) => {
      if (e.animationName === "tap-bounce" && e.target instanceof HTMLElement) {
        e.target.classList.remove("tap-bounce");
      }
    },
    { passive: true },
  );
}

const state = {
  lang: "vi" as Lang,
  view: "loading" as View,
  session: null as UploadSession | null,
  items: [] as Item[],
  sending: false,
  sentThisRound: 0,
  progress: 0, // 0..1
  progressIndex: 0,
  progressTotal: 0,
  message: null as null | { title: Key; body: Key; reload: boolean },
  pickError: "" as string,
  sendError: null as Key | null,
};

// ---------- language ----------

function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "vi" || saved === "en") return saved;
  } catch {
    // Storage blocked: fall back to browser language
  }
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  return langs.some((l) => l?.toLowerCase().startsWith("vi")) ? "vi" : "en";
}

function tr(key: Key, vars?: Record<string, string | number>) {
  return t(state.lang, key, vars);
}

function applyStaticText() {
  document.documentElement.lang = state.lang;
  document.title = state.lang === "vi" ? "Gửi ảnh nền - Cumulus Corner" : "Send a background - Cumulus Corner";
  document.querySelectorAll<HTMLElement>("[data-t]").forEach((node) => {
    node.textContent = tr(node.dataset.t as Key);
  });
}

// ---------- derived state ----------

const active = () => state.items.filter((i) => i.status !== "sent");
const readyCount = () => state.items.filter((i) => i.status === "ready").length;
const preparingCount = () => state.items.filter((i) => i.status === "preparing").length;

function remainingSlots(): number {
  const s = state.session;
  if (!s) return 0;
  return Math.max(0, s.maxFiles - s.uploaded - active().length);
}

function boothLabel() {
  return tr("booth", { n: state.session?.boothNumber ?? "" });
}

function msLeft(): number {
  return state.session ? new Date(state.session.expiresAt).getTime() - Date.now() : 0;
}

function formatLeft(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// ---------- render ----------

function showView(view: View) {
  state.view = view;
  for (const v of ["loading", "message", "form", "done"] as View[]) el(`view-${v}`).hidden = v !== view;
}

function renderClock() {
  const clock = el("clock");
  const s = state.session;
  if (!s || s.status !== "open" || state.view === "done") {
    clock.hidden = true;
    return;
  }
  const left = msLeft();
  clock.hidden = false;
  clock.textContent = tr("timeLeft", { t: formatLeft(left) });
  clock.classList.toggle("urgent", left < 60_000);
}

function renderItem(item: Item) {
  if (!item.el) {
    const li = document.createElement("li");
    li.className = "photo";
    li.innerHTML = `<div class="thumb"></div><div class="photo-meta"><span class="photo-state"></span><button type="button" class="remove"></button></div>`;
    li.querySelector<HTMLButtonElement>(".remove")!.addEventListener("click", () => removeItem(item.id));
    item.el = li;
    el("photos").append(li);
  }
  const li = item.el;
  li.dataset.status = item.status;
  const thumb = li.querySelector(".thumb")!;
  if (item.thumbUrl && !thumb.querySelector("img")) {
    const img = document.createElement("img");
    img.alt = item.name;
    img.src = item.thumbUrl;
    thumb.append(img);
  }
  const stateKey: Record<ItemStatus, Key> = { preparing: "preparing", ready: "ready", uploading: "sending", sent: "sent" };
  li.querySelector(".photo-state")!.textContent = tr(stateKey[item.status]);
  const btn = li.querySelector<HTMLButtonElement>(".remove")!;
  btn.textContent = tr("remove");
  btn.disabled = state.sending || item.status === "uploading" || item.status === "sent";
  btn.setAttribute("aria-label", `${tr("remove")} ${item.name}`);
}

function render() {
  applyStaticText();
  const s = state.session;

  el("mock-note").hidden = !api.mock;
  el("hero").hidden = !s || state.view === "loading";
  if (s) el("booth").textContent = boothLabel();
  renderClock();

  if (state.view === "message" && state.message) {
    el("msg-title").textContent = tr(state.message.title);
    el("msg-body").textContent = tr(state.message.body);
    el("reload").hidden = !state.message.reload;
  }

  if (state.view === "form" && s) {
    const left = s.maxFiles - s.uploaded;
    el("intro").textContent = left === 1 ? tr("introOne") : tr("intro", { max: left });
    state.items.forEach(renderItem);

    const input = el<HTMLInputElement>("file");
    const canPick = !state.sending && remainingSlots() > 0;
    input.disabled = !canPick;
    el("picker").hidden = !canPick && !state.sending && active().length > 0;
    el("picker").classList.toggle("empty", state.items.length === 0);
    el("pick-text").textContent = state.items.length ? tr("pickMore") : tr("pick");

    const pickErr = el("pick-error");
    pickErr.hidden = !state.pickError;
    pickErr.textContent = state.pickError;

    const consent = el<HTMLInputElement>("consent");
    consent.disabled = state.sending;

    const sendErr = el("send-error");
    sendErr.hidden = !state.sendError;
    sendErr.textContent = state.sendError ? tr(state.sendError) : "";

    el("progress").hidden = !state.sending;
    el("bar").style.width = `${Math.round(state.progress * 100)}%`;
    el("progress-text").textContent = tr("progress", { i: state.progressIndex, n: state.progressTotal });

    const send = el<HTMLButtonElement>("send");
    const n = readyCount();
    send.textContent = state.sending ? tr("sending") : state.sendError ? tr("retry") : n ? tr("send", { n }) : tr("sendNone");
    send.disabled = state.sending || !consent.checked || n === 0 || preparingCount() > 0;
  }

  if (state.view === "done" && s) {
    const n = state.sentThisRound || s.uploaded;
    el("done-title").textContent = tr("doneTitle", { n });
    el("done-body").textContent = tr("doneBody", { booth: boothLabel() });
    const canMore = s.uploaded < s.maxFiles && msLeft() > 0;
    el("more").hidden = !canMore;
    el("no-more").hidden = canMore;
  }
}

function showMessage(title: Key, body: Key, reload = false) {
  state.message = { title, body, reload };
  showView("message");
  render();
}

function handleSessionError(err: unknown) {
  const kind = err instanceof ApiError ? (err as ApiError).kind : "network";
  if (kind === "invalid") return showMessage("errInvalidTitle", "errInvalidBody");
  if (kind === "expired") return showMessage("errExpiredTitle", "errExpiredBody");
  if (kind === "closed") return showMessage("errClosedTitle", "errClosedBody");
  return false;
}

// ---------- pick images ----------

let idSeq = 0;

async function onFiles(files: FileList | null) {
  if (!files?.length) return;
  state.pickError = "";
  state.sendError = null;
  const slots = remainingSlots();
  const picked = Array.from(files);
  if (picked.length > slots) state.pickError = tr("errTooMany", { max: state.session?.maxFiles ?? 0 });

  const newItems: { item: Item; file: File }[] = picked.slice(0, slots).map((file) => ({
    file,
    item: { id: `i${++idSeq}`, name: file.name || "ảnh", status: "preparing" },
  }));
  newItems.forEach(({ item }) => state.items.push(item));
  render();

  // Process one image at a time so weak phones do not run out of memory
  for (const { item, file } of newItems) {
    try {
      const prepared = await prepareImage(file);
      if (state.session && prepared.blob.size > state.session.maxBytes) throw new ImageError("tooBig");
      if (!state.items.includes(item)) continue; // user removed it while preparing
      item.blob = prepared.blob;
      item.thumbUrl = URL.createObjectURL(prepared.thumb);
      item.status = "ready";
    } catch (err: unknown) {
      const kind = err instanceof ImageError ? (err as ImageError).kind : "decode";
      const key: Key = kind === "notImage" ? "errNotImage" : kind === "tooBig" ? "errTooBig" : "errDecode";
      state.pickError = tr(key, { name: item.name });
      dropItem(item);
    }
    render();
  }
}

function dropItem(item: Item) {
  if (item.thumbUrl) URL.revokeObjectURL(item.thumbUrl);
  item.el?.remove();
  state.items = state.items.filter((i) => i !== item);
}

function removeItem(id: string) {
  const item = state.items.find((i) => i.id === id);
  if (!item || state.sending) return;
  dropItem(item);
  state.pickError = "";
  render();
}

// ---------- upload ----------

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sendOne(item: Item, onBytes: (n: number) => void) {
  const blob = item.blob!;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    try {
      const slot = await api.createFile(token, blob.type || "image/jpeg", blob.size);
      await api.putFile(slot, blob, onBytes);
      await api.completeFile(token, slot.fileId);
      return;
    } catch (err: unknown) {
      lastErr = err;
      // Retry only on network errors; expired, closed, or too-many stop immediately
      if (!(err instanceof ApiError) || (err as ApiError).kind !== "network") throw err;
      onBytes(0);
      if (attempt < MAX_TRIES) await sleep(800 * attempt);
    }
  }
  throw lastErr;
}

async function send() {
  const consent = el<HTMLInputElement>("consent");
  const queue = state.items.filter((i) => i.status === "ready");
  if (!consent.checked || !queue.length || state.sending) return;

  state.sending = true;
  state.sendError = null;
  state.pickError = "";
  state.progressTotal = queue.length;
  const totalBytes = queue.reduce((sum, i) => sum + (i.blob?.size ?? 0), 0) || 1;
  let doneBytes = 0;
  render();

  try {
    for (const [index, item] of queue.entries()) {
      state.progressIndex = index + 1;
      item.status = "uploading";
      render();
      await sendOne(item, (bytes) => {
        state.progress = Math.min(1, (doneBytes + bytes) / totalBytes);
        el("bar").style.width = `${Math.round(state.progress * 100)}%`;
      });
      doneBytes += item.blob?.size ?? 0;
      item.status = "sent";
      state.sentThisRound += 1;
      if (state.session) state.session.uploaded += 1;
      render();
    }
    state.sending = false;
    showView("done");
    render();
  } catch (err: unknown) {
    state.sending = false;
    queue.forEach((i) => {
      if (i.status === "uploading") i.status = "ready";
    });
    if (err instanceof ApiError && (err as ApiError).kind === "tooMany") {
      state.sendError = null;
      state.pickError = tr("errTooMany", { max: state.session?.maxFiles ?? 0 });
      render();
      return;
    }
    if (handleSessionError(err) === false) {
      state.sendError = "errNetwork";
      render();
    }
  }
}

function sendMore() {
  state.items.filter((i) => i.status === "sent").forEach(dropItem);
  state.sentThisRound = 0;
  state.progress = 0;
  el<HTMLInputElement>("consent").checked = false;
  showView("form");
  render();
}

// ---------- open session ----------

async function load() {
  showView("loading");
  render();
  if (!token) return showMessage("errInvalidTitle", "errInvalidBody");
  try {
    state.session = await api.getSession(token);
  } catch (err) {
    if (handleSessionError(err) === false) showMessage("errLoad" as Key, "errLoad", true);
    return;
  }
  const s = state.session;
  if (s.status === "expired" || msLeft() <= 0) return showMessage("errExpiredTitle", "errExpiredBody");
  if (s.status === "closed") return showMessage("errClosedTitle", "errClosedBody");
  if (s.uploaded >= s.maxFiles) {
    showView("done");
    return render();
  }
  showView("form");
  render();
}

function tick() {
  if (!state.session) return;
  renderClock();
  const expired = msLeft() <= 0;
  if (expired && !state.sending && (state.view === "form" || state.view === "done")) {
    if (state.view === "form") showMessage("errExpiredTitle", "errExpiredBody");
    else render();
  }
}

// ---------- bootstrap (called after Svelte mounts the page shell) ----------

let started = false;

function initClient() {
  const apiBase = (import.meta.env.PUBLIC_UPLOAD_API as string | undefined)?.trim();
  api = apiBase ? httpApi(apiBase) : mockApi();
  const params = new URLSearchParams(location.search);
  token = params.get("t")?.trim() || (api.mock ? "demo" : "");
  state.lang = detectLang();
}

export function startUploadPage() {
  if (started) return;
  started = true;
  initClient();
  installTapFeedback();

  el("lang").addEventListener("click", () => {
    state.lang = state.lang === "vi" ? "en" : "vi";
    try {
      localStorage.setItem(LANG_KEY, state.lang);
    } catch {
      // If we cannot persist, detect again next visit
    }
    if (state.pickError) state.pickError = "";
    render();
  });

  el<HTMLInputElement>("file").addEventListener("change", (e) => {
    const input = e.currentTarget as HTMLInputElement;
    void onFiles(input.files);
    input.value = ""; // allow re-selecting the same file after removal
  });
  el("consent").addEventListener("change", render);
  el("send").addEventListener("click", () => void send());
  el("more").addEventListener("click", sendMore);
  el("reload").addEventListener("click", () => void load());

  window.addEventListener("beforeunload", (e) => {
    if (state.sending) e.preventDefault();
  });

  setInterval(tick, 1000);
  void load();
}