<script lang="ts">
  let { text, class: className = '' }: { text: string; class?: string } = $props();
</script>

<span class="tabular{className ? ` ${className}` : ''}">{text}</span>