<script lang="ts">
  /** Simulation panel stripped from VITE_POS_API builds. */
  let { visible }: { visible: boolean } = $props();
  $effect(() => {
    void visible;
  });
</script>