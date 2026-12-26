<script lang="ts">
  import { onMount } from "svelte";
  import type { ChecklistKind, ChecklistsToday } from "../api/types.ts";
  import { checklistNotice } from "../checklists.ts";
  import { now } from "../clock.ts";
  import { copy } from "../copy.ts";

  interface Props {
    today: ChecklistsToday;
    onOpen: (kind: ChecklistKind) => void;
  }

  let { today, onOpen }: Props = $props();

  let nowMs = $state(now().getTime());

  onMount(() => {
    const t = setInterval(() => {
      nowMs = now().getTime();
    }, 1000);
    return () => clearInterval(t);
  });

  const notice = $derived(checklistNotice(today, nowMs));
  const kinds: ChecklistKind[] = ["opening", "closing"];
</script>

<section class="staff-shift-bar" data-testid="checklist-bar">
  <div class="staff-shift-bar__text {notice.due ? 'font-medium' : ''}" data-testid="checklist-notice">
    {notice.text}
  </div>
  {#each kinds as kind (kind)}
    <button
      type="button"
      class={notice.due === kind ? "roomio-button" : "roomio-button-white"}
      data-testid={`checklist-open-${kind}`}
      onclick={() => onOpen(kind)}
    >
      {copy.checklistTitle[kind]}
    </button>
  {/each}
</section>
