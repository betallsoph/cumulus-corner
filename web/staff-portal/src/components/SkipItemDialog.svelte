<script lang="ts">
  import type { ChecklistSkipReason } from "../api/types.ts";
  import { noteMaxLength, staffNameMaxLength } from "../config.ts";
  import { copy } from "../copy.ts";
  import { errorText } from "../errorText.ts";

  interface Props {
    /** The item's name, as in the list. */
    item: string;
    reason: ChecklistSkipReason;
    onSkip: (staffName: string, note: string | null) => Promise<void>;
    onClose: () => void;
  }

  let { item, reason, onSkip, onClose }: Props = $props();

  // Starts empty, as when opening a shift: whoever lets an item pass says who they are.
  let staffName = $state("");
  let note = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);

  const valid = $derived(staffName.trim().length > 0);

  async function confirm(e: SubmitEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    busy = true;
    error = null;
    try {
      await onSkip(staffName.trim(), note.trim() || null);
      onClose();
    } catch (err) {
      error = errorText(err, { conflict: copy.checklistChanged, notFound: copy.checklistChanged });
    } finally {
      busy = false;
    }
  }
</script>

<div class="roomio-window-overlay" role="dialog" aria-modal="true">
  <form class="roomio-window p-6 max-w-md w-full" data-testid="skip-item-dialog" onsubmit={confirm}>
    <h2 class="text-lg font-semibold mb-2">
      {copy.checklistSkipTitle(copy.checklistSkip[reason], item)}
    </h2>
    <p class="text-sm mb-4">{copy.checklistSkipHint[reason]}</p>
    <label class="block text-sm">
      {copy.shiftStaffName}
      <input
        class="roomio-input w-full mt-1"
        maxlength={staffNameMaxLength}
        autocomplete="off"
        bind:value={staffName}
      />
    </label>
    <p class="text-sm mt-1 mb-4">{copy.checklistSkipReport}</p>
    <label class="block text-sm mb-2">
      {copy.checklistSkipNote}
      <textarea
        class="roomio-input w-full mt-1 min-h-[60px]"
        maxlength={noteMaxLength}
        bind:value={note}
      ></textarea>
    </label>
    {#if error}
      <p class="text-danger text-sm mb-2" role="status">{error}</p>
    {/if}
    <div class="flex gap-2 justify-end mt-4">
      <button type="button" class="roomio-button-white" onclick={onClose}>
        {copy.dialogCancel}
      </button>
      <button type="submit" class="roomio-button" disabled={!valid || busy}>
        {copy.dialogConfirm}
      </button>
    </div>
  </form>
</div>
