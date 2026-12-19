<script lang="ts">
  import { onMount } from "svelte";
  import { t } from "#lib/i18n";

  const vi = (k: Parameters<typeof t>[1]) => t("vi", k);

  onMount(() => {
    void import("#lib/upload").then(({ startUploadPage }) => startUploadPage());
  });
</script>

<svelte:head>
  <title>Gửi ảnh nền · Cumulus Corner</title>
</svelte:head>

<main class="page roomio-grid-bg">
  <header class="top">
    <span class="shop" data-t="shopName">{vi("shopName")}</span>
    <button type="button" class="lang roomio-display-link" id="lang" data-t="switchLang">{vi("switchLang")}</button>
  </header>

  <section class="hero" id="hero" hidden>
    <p class="lead" data-t="titleLead">{vi("titleLead")}</p>
    <!-- svelte-ignore a11y_missing_content -->
    <h1 class="booth" id="booth"></h1>
    <p class="clock" id="clock"></p>
  </section>

  <section class="view view--card roomio-card" id="view-loading">
    <p class="muted" data-t="loading">{vi("loading")}</p>
  </section>

  <section class="view view--card roomio-card" id="view-message" hidden>
    <!-- svelte-ignore a11y_missing_content -->
    <h2 id="msg-title"></h2>
    <p id="msg-body"></p>
    <button type="button" class="roomio-button-white btn-block" id="reload" data-t="reload" hidden>{vi("reload")}</button>
  </section>

  <section class="view" id="view-form" hidden>
    <p class="intro" id="intro"></p>
    <ul class="photos" id="photos" aria-live="polite"></ul>
    <label class="picker roomio-button-white btn-block empty" id="picker">
      <input class="visually-hidden" type="file" id="file" accept="image/*" multiple />
      <span id="pick-text">{vi("pick")}</span>
    </label>
    <p class="error" id="pick-error" role="alert" hidden></p>

    <label class="consent">
      <input type="checkbox" id="consent" />
      <span data-t="consent">{vi("consent")}</span>
    </label>

    <div class="actions">
      <p class="error" id="send-error" role="alert" hidden></p>
      <div class="progress" id="progress" hidden>
        <div class="bar"><span id="bar"></span></div>
        <p id="progress-text"></p>
      </div>
      <button type="button" class="roomio-button btn-block" id="send" disabled>{vi("sendNone")}</button>
    </div>
  </section>

  <section class="view view--card roomio-card" id="view-done" hidden>
    <!-- svelte-ignore a11y_missing_content -->
    <h2 id="done-title"></h2>
    <p id="done-body"></p>
    <button type="button" class="roomio-button-white btn-block" id="more" data-t="sendMore">{vi("sendMore")}</button>
    <p class="muted" id="no-more" data-t="noMore" hidden>{vi("noMore")}</p>
  </section>

  <footer>
    <p class="foot" data-t="footnote">{vi("footnote")}</p>
    <p class="foot banner roomio-card" id="mock-note" data-t="mock" hidden>{vi("mock")}</p>
  </footer>
</main>