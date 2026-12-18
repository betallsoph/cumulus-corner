<script lang="ts">
  import { onMount } from "svelte";
  import "../styles/global.css";
  import { attachDocumentTapFeedback } from "../document-tap-feedback-runtime.ts";
  import { consumeDeviceKeyFromLocation } from "../storage.ts";

  let { children } = $props();

  onMount(() => {
    consumeDeviceKeyFromLocation();
    return attachDocumentTapFeedback();
  });
</script>

{@render children()}