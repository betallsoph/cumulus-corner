<script lang="ts">
  import { t } from "#lib/i18n";
  import { detectPhoneLang } from "#lib/lang";

  const lang = detectPhoneLang();
</script>

<svelte:head>
  <title>{t(lang, "pageTitle")}</title>
</svelte:head>

<main class="page" data-download-shell>
  <span class="visually-hidden" data-download-shell-status>Download portal shell</span>
  <section class="view">
    <h2>{t(lang, "notFoundTitle")}</h2>
    <p>{t(lang, "notFoundBody")}</p>
  </section>
</main>
