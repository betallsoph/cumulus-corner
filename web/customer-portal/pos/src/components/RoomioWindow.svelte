<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { StyleValue } from '../svelte-html.ts';

  let {
    children,
    class: className = '',
    style,
  }: {
    children: Snippet;
    class?: string;
    style?: StyleValue;
  } = $props();
</script>

<div class="roomio-window{className ? ` ${className}` : ''}" {style}>
  <div class="roomio-window-bar">
    <div class="roomio-window-dots" aria-hidden="true">
      <span class="roomio-window-dot bg-red-200"></span>
      <span class="roomio-window-dot bg-yellow-200"></span>
      <span class="roomio-window-dot bg-green-200"></span>
    </div>
  </div>
  {@render children()}
</div>