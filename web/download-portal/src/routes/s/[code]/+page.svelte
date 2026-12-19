<script lang="ts">
  import { onMount } from "svelte";
  import {
    DownloadApiError,
    getDownloadSession,
    getDownloadUnlockStatus,
    readDownloadApiBase,
    startDownloadUnlock,
  } from "#lib/api";
  import { readDownloadApiErrorKind } from "#lib/api-error";
  import { readDownloadSessionCodeFromPathname } from "#lib/download-session-code";
  import { sortDownloadFiles } from "#lib/file-order";
  import { formatDownloadDate, formatVnd } from "#lib/format";
  import { t, type Lang } from "#lib/i18n";
  import { resolveDownloadLang, toggleDownloadLang } from "#lib/lang";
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

  const code = $derived(readDownloadSessionCodeFromPathname());

  let lang = $state<Lang>("vi");
  let screen = $state<Screen>("loading");
  let session = $state<DownloadSession | null>(null);
  let loadGen = $state(0);

  let fullFile = $state<DownloadFile | null>(null);
  let paymentOpen = $state(false);
  let payment = $state<UnlockPayment | null>(null);
  let paymentStatus = $state<"pending" | "paid" | "expired" | null>(null);
  let unlockBusy = $state(false);
  let copiedKey = $state<string | null>(null);

  const sortedFiles = $derived(session ? sortDownloadFiles(session.files) : []);
  const showDownloads = $derived(screen === "ready");
  const useMock = $derived(!readDownloadApiBase());

  function tr(key: Parameters<typeof t>[1], vars: Record<string, string | number> = {}) {
    return t(lang, key, vars);
  }

  async function loadSession(): Promise<DownloadSession | null> {
    if (!code) {
      screen = "not-found";
      session = null;
      return null;
    }
    const gen = ++loadGen;
    if (!session) screen = "loading";
    try {
      const data = await getDownloadSession(code);
      if (gen !== loadGen) return data;
      session = data;
      lang = resolveDownloadLang(data.lang);
      if (data.status === "processing") screen = "processing";
      else if (data.status === "ready") screen = "ready";
      else if (data.status === "locked") screen = "locked";
      else if (data.status === "expired") screen = "expired";
      else screen = "network";
      if (fullFile) {
        const refreshed = data.files.find((f) => f.id === fullFile!.id);
        fullFile = refreshed ?? null;
      }
      return data;
    } catch (e) {
      if (gen !== loadGen) return null;
      session = null;
      const kind = readDownloadApiErrorKind(e);
      if (kind === "not-found") screen = "not-found";
      else if (kind === "too-many") screen = "too-many";
      else screen = "network";
      return null;
    }
  }

  function retryLoad() {
    void loadSession();
  }

  async function fetchFileBlob(
    file: DownloadFile,
    freshSession?: DownloadSession | null,
  ): Promise<Blob> {
    const active = freshSession ?? session;
    const url = active?.files.find((f) => f.id === file.id)?.url ?? file.url;
    let res = await fetch(url, { cache: "no-store" });
    if (res.status === 403) {
      const next = await loadSession();
      const retryUrl = next?.files.find((f) => f.id === file.id)?.url ?? url;
      res = await fetch(retryUrl, { cache: "no-store" });
    }
    if (!res.ok) throw new DownloadApiError("network", `HTTP ${res.status}`);
    return res.blob();
  }

  async function saveFile(file: DownloadFile) {
    try {
      const blob = await fetchFileBlob(file);
      const type = blob.type || file.contentType;
      const f = new File([blob], file.fileName, { type });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [f] })) {
        await navigator.share({ files: [f] });
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = file.fileName;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      // user cancelled share or network failure
    }
  }

  async function openUnlockSheet() {
    if (!code || unlockBusy) return;
    unlockBusy = true;
    try {
      payment = await startDownloadUnlock(code);
      paymentStatus = "pending";
      paymentOpen = true;
    } catch (e) {
      const kind = readDownloadApiErrorKind(e);
      if (kind === "too-many") screen = "too-many";
      else if (kind !== "conflict") screen = "network";
    } finally {
      unlockBusy = false;
    }
  }

  async function pollUnlockOnce() {
    if (!code || !payment || paymentStatus !== "pending") return;
    try {
      const st = await getDownloadUnlockStatus(code, payment.paymentId);
      if (st.status === "paid") {
        paymentStatus = "paid";
        paymentOpen = false;
        payment = null;
        await loadSession();
      } else if (st.status === "expired") {
        paymentStatus = "expired";
      }
    } catch {
      // keep polling on transient errors
    }
  }

  async function copyField(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      copiedKey = key;
      setTimeout(() => {
        if (copiedKey === key) copiedKey = null;
      }, 2000);
    } catch {
      // ignore
    }
  }

  function closePayment() {
    paymentOpen = false;
  }

  function closeFullView() {
    fullFile = null;
  }

  function onLangToggle() {
    lang = toggleDownloadLang(lang);
  }

  $effect(() => {
    if (screen !== "processing" || typeof document === "undefined") return;
    const tick = () => {
      if (!document.hidden) void loadSession();
    };
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  });

  $effect(() => {
    if (!paymentOpen || paymentStatus !== "pending" || typeof document === "undefined") return;
    const tick = () => {
      if (!document.hidden) void pollUnlockOnce();
    };
    void pollUnlockOnce();
    const id = window.setInterval(tick, 3000);
    return () => window.clearInterval(id);
  });

  onMount(() => {
    void loadSession();
    const onVis = () => {
      if (!document.hidden && screen === "processing") void loadSession();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  });
</script>

<svelte:head>
  <title>{tr("pageTitle")}</title>
</svelte:head>

<main class="page" data-download-shell>
  <span class="visually-hidden" data-download-shell-status>Download portal shell</span>

  <header class="top">
    <span class="shop">{tr("shopName")}</span>
    <button type="button" class="lang" onclick={onLangToggle}>{tr("switchLang")}</button>
  </header>

  {#if code}
    <p class="visually-hidden" data-session-code>{code}</p>
  {/if}

  {#if screen === "loading"}
    <section class="view" aria-live="polite">
      <p class="muted">{tr("loading")}</p>
    </section>
  {:else if screen === "processing"}
    <section class="view" aria-live="polite">
      <h2>{tr("processingTitle")}</h2>
      <p>{tr("processingBody")}</p>
      <div class="progress">
        <div class="bar" role="progressbar" aria-label={tr("processingTitle")}>
          <span></span>
        </div>
      </div>
    </section>
  {:else if screen === "ready" && session}
    <section class="view" aria-live="polite">
      <p class="meta">{tr("readyShotDate", { date: formatDownloadDate(session.shotAt) })}</p>
      <p class="meta muted-line">
        {tr("readyKeepUntil", { date: formatDownloadDate(session.expiresAt) })}
      </p>
      <ul class="grid">
        {#each sortedFiles as file (file.id)}
          <li class="grid-item">
            <button type="button" class="thumb-btn" onclick={() => (fullFile = file)}>
              <div class="thumb">
                <img src={file.thumbUrl} alt="" width={file.width} height={file.height} loading="lazy" />
              </div>
            </button>
          </li>
        {/each}
      </ul>
      {#if session.zip}
        <a class="btn-primary" href={session.zip.url} download>{tr("downloadAll")}</a>
      {/if}
    </section>
  {:else if screen === "locked" && session}
    <section class="view" aria-live="polite">
      {#if session.unlock}
        <p class="banner">
          {tr("lockedBanner", { amount: formatVnd(session.unlock.amount) })}
        </p>
      {/if}
      <ul class="grid">
        {#each sortedFiles as file (file.id)}
          <li class="grid-item">
            <button type="button" class="thumb-btn" onclick={() => (fullFile = file)}>
              <div class="thumb">
                <img src={file.thumbUrl} alt="" width={file.width} height={file.height} loading="lazy" />
              </div>
            </button>
          </li>
        {/each}
      </ul>
      <button
        type="button"
        class="btn-primary"
        disabled={unlockBusy}
        onclick={() => void openUnlockSheet()}
      >
        {tr("unlock")}
      </button>
    </section>
  {:else if screen === "expired" && session}
    <section class="view">
      <h2>{tr("expiredTitle")}</h2>
      <p>{tr("expiredBody", { date: formatDownloadDate(session.expiresAt) })}</p>
    </section>
  {:else if screen === "not-found"}
    <section class="view">
      <h2>{tr("notFoundTitle")}</h2>
      <p>{tr("notFoundBody")}</p>
    </section>
  {:else if screen === "too-many"}
    <section class="view">
      <h2>{tr("tooManyTitle")}</h2>
      <p>{tr("tooManyBody")}</p>
    </section>
  {:else}
    <section class="view">
      <h2>{tr("networkTitle")}</h2>
      <p>{tr("networkBody")}</p>
      <button type="button" class="btn-secondary" onclick={retryLoad}>{tr("retry")}</button>
    </section>
  {/if}

  <footer>
    <p class="foot">{tr("footnote")}</p>
    {#if useMock}
      <p class="foot">{tr("mock")}</p>
    {/if}
  </footer>
</main>

{#if fullFile}
  <div class="overlay" role="dialog" aria-modal="true">
    <button type="button" class="overlay-close" onclick={closeFullView}>{tr("fullViewClose")}</button>
    <div class="overlay-media">
      {#if fullFile.kind === "video"}
        <video src={fullFile.url} controls playsinline preload="metadata">
          <track kind="captions" />
        </video>
      {:else}
        <img src={fullFile.url} alt="" width={fullFile.width} height={fullFile.height} />
      {/if}
    </div>
    {#if showDownloads}
      <button type="button" class="btn-primary" style="margin-top: 12px" onclick={() => void saveFile(fullFile!)}>
        {tr("save")}
      </button>
    {/if}
  </div>
{/if}

{#if paymentOpen && payment}
  <div
    class="sheet-backdrop"
    role="presentation"
    onclick={closePayment}
    onkeydown={(e) => e.key === "Escape" && closePayment()}
  ></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pay-title">
    <h2 id="pay-title">{tr("paymentTitle")}</h2>
    <div class="qr-wrap">
      <img src={payment.qrImageUrl} alt="" width={400} height={400} />
    </div>
    <p class="qr-hint">{tr("qrHint")}</p>
    <ul class="copy-list">
      <li class="copy-row">
        <div>
          <span class="copy-label">{tr("bankName")}</span>
          <span class="copy-value">{payment.bank.bankName}</span>
        </div>
        <button
          type="button"
          class="copy-btn"
          onclick={() => void copyField("bank", payment!.bank.bankName)}
        >
          {copiedKey === "bank" ? tr("copied") : tr("copy")}
        </button>
      </li>
      <li class="copy-row">
        <div>
          <span class="copy-label">{tr("accountNumber")}</span>
          <span class="copy-value">{payment.bank.accountNumber}</span>
        </div>
        <button
          type="button"
          class="copy-btn"
          onclick={() => void copyField("acct", payment!.bank.accountNumber)}
        >
          {copiedKey === "acct" ? tr("copied") : tr("copy")}
        </button>
      </li>
      <li class="copy-row">
        <div>
          <span class="copy-label">{tr("accountName")}</span>
          <span class="copy-value">{payment.bank.accountName}</span>
        </div>
        <button
          type="button"
          class="copy-btn"
          onclick={() => void copyField("name", payment!.bank.accountName)}
        >
          {copiedKey === "name" ? tr("copied") : tr("copy")}
        </button>
      </li>
      <li class="copy-row">
        <div>
          <span class="copy-label">{tr("amount")}</span>
          <span class="copy-value">{formatVnd(payment.amount)}</span>
        </div>
        <button
          type="button"
          class="copy-btn"
          onclick={() => void copyField("amount", String(payment!.amount))}
        >
          {copiedKey === "amount" ? tr("copied") : tr("copy")}
        </button>
      </li>
      <li class="copy-row">
        <div>
          <span class="copy-label">{tr("transferNote")}</span>
          <span class="copy-value">{payment.bank.transferNote}</span>
        </div>
        <button
          type="button"
          class="copy-btn"
          onclick={() => void copyField("note", payment!.bank.transferNote)}
        >
          {copiedKey === "note" ? tr("copied") : tr("copy")}
        </button>
      </li>
    </ul>
    {#if paymentStatus === "pending"}
      <p class="sheet-status">{tr("waitingPayment")}</p>
    {:else if paymentStatus === "expired"}
      <p class="sheet-status">{tr("paymentExpired")}</p>
    {/if}
    <div class="sheet-actions">
      {#if paymentStatus === "expired"}
        <button type="button" class="btn-primary" onclick={() => void openUnlockSheet()}>
          {tr("startUnlockAgain")}
        </button>
      {/if}
      <button type="button" class="btn-secondary" onclick={closePayment}>{tr("close")}</button>
    </div>
  </div>
{/if}