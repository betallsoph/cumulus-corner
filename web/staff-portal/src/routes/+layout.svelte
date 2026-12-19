<script lang="ts">
  import { onMount } from "svelte";
  import "../styles/global.css";
  import { attachDocumentTapFeedback } from "../document-tap-feedback-runtime.ts";
  let { children } = $props();

  onMount(() => {
    return attachDocumentTapFeedback();
  });
</script>

{@render children()}