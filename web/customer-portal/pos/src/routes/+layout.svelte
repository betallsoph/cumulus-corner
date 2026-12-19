<script lang="ts">
  import { onMount } from 'svelte';
  import '../styles/global.css';
  import { installWebKitZoomGuard } from '../webkitZoomGuard.ts';

  let { children } = $props();

  onMount(() => {
    installWebKitZoomGuard();
    document.body.classList.add('pos-kiosk');
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  });
</script>

{@render children()}