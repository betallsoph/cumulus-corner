<script lang="ts">
  import { readDownloadSessionCodeFromPathname } from "#lib/download-session-code";

  const code = $derived(readDownloadSessionCodeFromPathname());
</script>

<svelte:head>
  <title>Tải ảnh · Cumulus Corner</title>
</svelte:head>

<main class="page" data-download-shell>
  <p class="muted" data-download-shell-status>Download portal shell</p>
  {#if code}
    <p class="muted" data-session-code hidden>{code}</p>
  {/if}
</main>