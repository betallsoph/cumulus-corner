<script lang="ts">
  import { onMount, untrack } from "svelte";
  import type { PrinterStatus } from "../api/print.ts";
  import type { ChecklistItem, ChecklistKind } from "../api/types.ts";
  import { canUndo, itemHelp, itemLabel, itemName, itemsLeft, itemText } from "../checklists.ts";
  import { staffNameMaxLength } from "../config.ts";
  import { copy } from "../copy.ts";
  import { errorText } from "../errorText.ts";
  import { clockTime, clockTimeSeconds } from "../format.ts";
  import { createChecklist } from "../state/checklist.svelte.ts";
  import SkipItemDialog from "./SkipItemDialog.svelte";

  interface Props {
    kind: ChecklistKind;
    /** What the board already hears about by itself. A change of it is worth a new look at once. */
    changes: unknown[];
    printers: PrinterStatus[];
    onOpenShift: () => void;
    onCloseShift: () => void;
    onPaperLoaded: (printer: PrinterStatus) => void;
    onClose: () => void;
  }

  let { kind, changes, printers, onOpenShift, onCloseShift, onPaperLoaded, onClose }: Props =
    $props();

  const checklist = untrack(() => createChecklist(kind));
  let staffName = $state("");
  let skipping = $state<ChecklistItem | null>(null);
  let error = $state<string | null>(null);

  const list = $derived(checklist.list);
  const left = $derived(list ? itemsLeft(list) : 0);
  const canFinish = $derived(
    checklist.reachable && !checklist.busy && list?.ready === true && staffName.trim().length > 0,
  );
  const groups = $derived(
    (["machine", "person"] as const).map((by) => ({
      title: by === "machine" ? copy.checklistMachine : copy.checklistPerson,
      items: list?.items.filter((i) => i.by === by) ?? [],
    })),
  );

  onMount(() => checklist.start());

  $effect(() => {
    void [changes, printers];
    untrack(() => void checklist.refresh());
  });

  async function press(work: () => Promise<void>) {
    error = null;
    try {
      await work();
    } catch (e) {
      error = errorText(e, {
        checklist_not_ready: copy.checklistNotReady,
        conflict: copy.checklistChanged,
        notFound: copy.checklistChanged,
      });
    }
  }

  function finish(e: SubmitEvent) {
    e.preventDefault();
    if (canFinish) void press(() => checklist.finish(staffName.trim()));
  }
</script>

{#snippet help(item: ChecklistItem)}
  {@const by = itemHelp(item)}
  {#if by === "open-shift"}
    <button type="button" class="roomio-button" onclick={onOpenShift}>{copy.shiftOpen}</button>
  {:else if by === "close-shift"}
    <button type="button" class="roomio-button" onclick={onCloseShift}>{copy.shiftClose}</button>
  {:else if by}
    {@const printer = printers.find((p) => p.id === by.paperFor)}
    {#if printer}
      <button type="button" class="roomio-button" onclick={() => onPaperLoaded(printer)}>
        {copy.paperLoaded}
      </button>
    {/if}
  {/if}
{/snippet}

<div class="roomio-window-overlay" role="dialog" aria-modal="true">
  <div class="roomio-window p-6 max-w-5xl w-full" data-testid="checklist-dialog">
    <h2 class="text-lg font-semibold">{copy.checklistTitle[kind]}</h2>
    <p class="text-sm mb-4" data-testid="checklist-when">
      {#if !list}
        {copy.checklistChecking}
      {:else if list.finishedAt}
        {copy.checklistDone[kind](clockTime(list.finishedAt), list.finishedBy ?? "—")}
      {:else}
        {copy.checklistCheckedAt(clockTimeSeconds(list.checkedAt))}
      {/if}
    </p>
    {#if !checklist.reachable}
      <p class="text-danger mb-4" role="status">{copy.checklistUnreachable}</p>
    {/if}

    {#if list}
      <div class="staff-checklist">
        {#each groups as group (group.title)}
          <h3 class="staff-checklist__title">{group.title}</h3>
          {#each group.items as item (item.key)}
            {@const label = itemLabel(item)}
            <div class="staff-checklist__item" data-testid={`checklist-item-${item.key}`}>
              <div>
                <span class="roomio-label {label.tone}">{label.text}</span>
              </div>
              <div class="staff-checklist__text">
                <div class="font-medium">{itemName(kind, item)}</div>
                <div class="text-sm">{itemText(item)}</div>
              </div>
              <div class="staff-checklist__actions">
                {#if !list.finishedAt}
                  {@render help(item)}
                  {#if item.skip && item.state !== "skipped"}
                    <button
                      type="button"
                      class="roomio-button-white"
                      disabled={checklist.busy}
                      onclick={() => {
                        error = null;
                        skipping = item;
                      }}
                    >
                      {copy.checklistSkip[item.skip]}
                    </button>
                  {/if}
                  {#if item.state === "todo"}
                    <button
                      type="button"
                      class="roomio-button"
                      disabled={checklist.busy}
                      onclick={() => press(() => checklist.tick(item.key, true))}
                    >
                      {copy.checklistTick}
                    </button>
                  {:else if canUndo(item, list)}
                    <button
                      type="button"
                      class="roomio-button-white"
                      disabled={checklist.busy}
                      onclick={() => press(() => checklist.tick(item.key, false))}
                    >
                      {copy.checklistUndo}
                    </button>
                  {/if}
                {/if}
              </div>
            </div>
          {/each}
        {/each}
      </div>
    {/if}

    {#if error}
      <p class="text-danger text-sm mt-4" role="status">{error}</p>
    {/if}
    <form class="staff-checklist__footer" onsubmit={finish}>
      {#if list && !list.finishedAt}
        <p class="staff-checklist__left {left > 0 ? 'font-medium' : ''}" data-testid="checklist-left">
          {left > 0 ? copy.checklistLeft(left) : copy.checklistReady}
        </p>
        <label class="text-sm">
          {copy.checklistName}
          <input
            class="roomio-input ml-2"
            maxlength={staffNameMaxLength}
            autocomplete="off"
            bind:value={staffName}
          />
        </label>
      {:else}
        <p class="staff-checklist__left"></p>
      {/if}
      <button type="button" class="roomio-button-white" onclick={onClose}>
        {copy.checklistBack}
      </button>
      {#if list?.finishedAt}
        <button
          type="button"
          class="roomio-button-white"
          disabled={checklist.busy}
          onclick={() => press(checklist.restart)}
        >
          {copy.checklistRestart}
        </button>
      {:else}
        <button type="submit" class="roomio-button" disabled={!canFinish}>
          {copy.checklistFinish[kind]}
        </button>
      {/if}
    </form>
  </div>
</div>

{#key skipping?.key}
  {#if skipping?.skip}
    {@const item = skipping}
    <SkipItemDialog
      item={itemName(kind, item)}
      reason={skipping.skip}
      onSkip={(name, note) => checklist.skip(item.key, name, note)}
      onClose={() => {
        skipping = null;
      }}
    />
  {/if}
{/key}
