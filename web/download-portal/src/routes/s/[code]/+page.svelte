<script lang="ts">
  import { onMount } from "svelte";
  import { t } from "#lib/i18n";
  import { detectPhoneLang } from "#lib/lang";

  const lang = detectPhoneLang();
  const vi = (k: Parameters<typeof t>[1]) => t(lang, k);

  onMount(() => {
    void import("#lib/download").then(({ startDownloadPage }) => startDownloadPage());
  });
</script>

<svelte:head>
  <title>{vi("pageTitle")}</title>
</svelte:head>

<main class="page roomio-grid-bg" data-download-shell>
  <span class="visually-hidden" data-download-shell-status>Download portal shell</span>

  <header class="top">
    <span class="shop" data-t="shopName">{vi("shopName")}</span>
    <button type="button" class="lang" id="lang" data-t="switchLang">{vi("switchLang")}</button>
  </header>

  <section class="view" id="view-loading" aria-live="polite">
    <p class="muted roomio-card message-card message-card--inline" data-t="loading">{vi("loading")}</p>
  </section>

  <section class="view" id="view-processing" hidden aria-live="polite">
    <div class="roomio-card message-card">
      <h2 data-t="processingTitle">{vi("processingTitle")}</h2>
      <p data-t="processingBody">{vi("processingBody")}</p>
      <div class="progress">
        <div class="bar" role="progressbar">
          <span></span>
        </div>
      </div>
    </div>
  </section>

  <section class="view" id="view-ready" hidden aria-live="polite">
    <p class="meta" id="ready-shot"></p>
    <p class="meta muted-line" id="ready-expires"></p>
    <ul class="grid" id="grid"></ul>
    <a class="btn-primary roomio-button bg-blue-200" id="download-all" href="/" download hidden>{vi("downloadAll")}</a>
  </section>

  <section class="view" id="view-locked" hidden aria-live="polite">
    <p class="banner roomio-card" id="locked-banner" hidden></p>
    <ul class="grid" id="grid-locked"></ul>
    <button type="button" class="btn-primary roomio-button bg-blue-200" id="unlock-btn" data-t="unlock">{vi("unlock")}</button>
  </section>

  <section class="view" id="view-expired" hidden>
    <div class="roomio-card message-card">
      <h2 data-t="expiredTitle">{vi("expiredTitle")}</h2>
      <p id="expired-body"></p>
    </div>
  </section>

  <section class="view" id="view-not-found" hidden>
    <div class="roomio-card message-card">
      <h2 data-t="notFoundTitle">{vi("notFoundTitle")}</h2>
      <p data-t="notFoundBody">{vi("notFoundBody")}</p>
    </div>
  </section>

  <section class="view" id="view-too-many" hidden>
    <div class="roomio-card message-card">
      <h2 data-t="tooManyTitle">{vi("tooManyTitle")}</h2>
      <p data-t="tooManyBody">{vi("tooManyBody")}</p>
    </div>
  </section>

  <section class="view" id="view-network" hidden>
    <div class="roomio-card message-card">
      <h2 data-t="networkTitle">{vi("networkTitle")}</h2>
      <p data-t="networkBody">{vi("networkBody")}</p>
    </div>
    <button type="button" class="btn-secondary roomio-button-white" id="retry" data-t="retry">{vi("retry")}</button>
  </section>

  <footer>
    <p class="foot" data-t="footnote">{vi("footnote")}</p>
    <p class="foot" id="mock-note" data-t="mock" hidden>{vi("mock")}</p>
  </footer>
</main>

<div class="overlay" id="overlay" role="dialog" aria-modal="true" hidden>
  <button type="button" class="overlay-close roomio-button-white" id="overlay-close" data-t="fullViewClose">{vi("fullViewClose")}</button>
  <div class="overlay-media" id="overlay-media"></div>
  <button type="button" class="btn-primary roomio-button bg-blue-200" id="overlay-save" style="margin-top: 12px" hidden data-t="save">{vi("save")}</button>
</div>

<div class="sheet-backdrop" id="sheet-backdrop" role="presentation" hidden></div>
<div class="sheet roomio-card" id="payment-sheet" role="dialog" aria-modal="true" aria-labelledby="pay-title" hidden>
  <h2 id="pay-title" data-t="paymentTitle">{vi("paymentTitle")}</h2>
  <div class="qr-wrap roomio-card">
    <img id="pay-qr" alt="" width="400" height="400" />
  </div>
  <p class="qr-hint" data-t="qrHint">{vi("qrHint")}</p>
  <ul class="copy-list">
    <li class="copy-row roomio-card">
      <div>
        <span class="copy-label" data-t="bankName">{vi("bankName")}</span>
        <span class="copy-value" id="pay-bank"></span>
      </div>
      <button type="button" class="copy-btn" data-copy-key="bank" data-copy-target="pay-bank">{vi("copy")}</button>
    </li>
    <li class="copy-row roomio-card">
      <div>
        <span class="copy-label" data-t="accountNumber">{vi("accountNumber")}</span>
        <span class="copy-value" id="pay-acct"></span>
      </div>
      <button type="button" class="copy-btn" data-copy-key="acct" data-copy-target="pay-acct">{vi("copy")}</button>
    </li>
    <li class="copy-row roomio-card">
      <div>
        <span class="copy-label" data-t="accountName">{vi("accountName")}</span>
        <span class="copy-value" id="pay-name"></span>
      </div>
      <button type="button" class="copy-btn" data-copy-key="name" data-copy-target="pay-name">{vi("copy")}</button>
    </li>
    <li class="copy-row roomio-card">
      <div>
        <span class="copy-label" data-t="amount">{vi("amount")}</span>
        <span class="copy-value" id="pay-amount"></span>
      </div>
      <button type="button" class="copy-btn" data-copy-key="amount" data-copy-target="pay-amount">{vi("copy")}</button>
    </li>
    <li class="copy-row roomio-card">
      <div>
        <span class="copy-label" data-t="transferNote">{vi("transferNote")}</span>
        <span class="copy-value" id="pay-note"></span>
      </div>
      <button type="button" class="copy-btn" data-copy-key="note" data-copy-target="pay-note">{vi("copy")}</button>
    </li>
  </ul>
  <p class="sheet-status roomio-card" id="pay-wait" data-t="waitingPayment" hidden>{vi("waitingPayment")}</p>
  <p class="sheet-status roomio-card" id="pay-expired" data-t="paymentExpired" hidden>{vi("paymentExpired")}</p>
  <div class="sheet-actions">
    <button type="button" class="btn-primary roomio-button bg-blue-200" id="pay-restart" data-t="startUnlockAgain" hidden>
      {vi("startUnlockAgain")}
    </button>
    <button type="button" class="btn-secondary roomio-button-white" id="sheet-close" data-t="close">{vi("close")}</button>
  </div>
</div>