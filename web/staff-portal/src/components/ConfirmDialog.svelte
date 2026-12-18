<script lang="ts">
  import { copy } from "../copy.ts";
  import { noteMaxLength } from "../config.ts";
  import { ApiError } from "../api/errors.ts";

  interface Props {
    open: boolean;
    title: string;
    needsNote: boolean;
    onConfirm: (note: string | null) => Promise<void>;
    onClose: () => void;
  }

  let { open, title, needsNote, onConfirm, onClose }: Props = $props();

  let note = $state("");
  let error = $state<string | null>(null);
  let busy = $state(false);

  const disabled = $derived(needsNote && note.trim().length === 0);

  async function confirm() {
    busy = true;
    try {
      await onConfirm(needsNote ? note.trim() : null);
      onClose();
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.kind === "conflict") error = copy.errorConflict;
        else if (e.kind === "invalid") error = e.message || copy.errorInvalid;
        else if (e.kind === "notFound") error = copy.errorNotFound;
        else if (e.kind === "unauthorized") error = copy.unauthorized;
        else error = copy.errorRetry;
      } else error = copy.errorRetry;
    } finally {
      busy = false;
    }
  }
</script>

{#if open}
  <div class="roomio-window-overlay" role="dialog" aria-modal="true">
    <div class="roomio-window p-6 max-w-md w-full">
      <h2 class="text-lg font-semibold mb-4">{title}</h2>
      {#if needsNote}
        <label class="block text-sm mb-2">
          {copy.noteLabel}
          <textarea
            class="roomio-input w-full mt-1 min-h-[80px]"
            maxlength={noteMaxLength}
            bind:value={note}
          ></textarea>
        </label>
      {/if}
      {#if error}
        <p class="text-danger text-sm mb-2">{error}</p>
      {/if}
      <div class="flex gap-2 justify-end mt-4">
        <button type="button" class="roomio-button-white" onclick={onClose}>
          {copy.dialogCancel}
        </button>
        <button
          type="button"
          class="roomio-button"
          disabled={disabled || busy}
          onclick={confirm}
        >
          {copy.dialogConfirm}
        </button>
      </div>
    </div>
  </div>
{/if}