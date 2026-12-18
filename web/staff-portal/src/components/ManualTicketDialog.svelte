<script lang="ts">
  import { ApiError } from "../api/errors.ts";
  import { copy } from "../copy.ts";
  import { money } from "../format.ts";
  import { packageTierBgClass } from "../packageTier.ts";
  import type { Catalog } from "../api/types.ts";

  interface Props {
    open: boolean;
    catalog: Catalog | null;
    onCreate: (packageId: string, people: number, note: string | null) => Promise<void>;
    onClose: () => void;
  }

  let { open, catalog, onCreate, onClose }: Props = $props();

  let packageId = $state<string | null>(null);
  let people = $state(2);
  let note = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);

  const pkg = $derived(catalog?.packages.find((p) => p.id === packageId));
  const amount = $derived(pkg?.priceVnd ?? 0);

  const sortedPackages = $derived(
    catalog ? [...catalog.packages].sort((a, b) => a.tier - b.tier) : [],
  );

  async function create() {
    if (!packageId) return;
    busy = true;
    error = null;
    try {
      await onCreate(packageId, people, note.trim() || null);
      onClose();
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.kind === "invalid") error = e.message || copy.errorInvalid;
        else if (e.kind === "unauthorized") error = copy.unauthorized;
        else error = copy.errorRetry;
      } else error = copy.errorRetry;
    } finally {
      busy = false;
    }
  }
</script>

{#if open && catalog}
  <div class="roomio-window-overlay" role="dialog" aria-modal="true">
    <div class="roomio-window p-6 max-w-lg w-full" data-testid="manual-ticket-dialog">
      <h2 class="text-lg font-semibold mb-4">{copy.manualTitle}</h2>
      <div class="staff-package-btns">
        {#each sortedPackages as p (p.id)}
          {@const bg = packageTierBgClass(p.tier)}
          <button
            type="button"
            class="roomio-button-white px-4 py-3 {bg ?? ''} {packageId === p.id
              ? 'ring-2 ring-blue-500'
              : ''}"
            onclick={() => {
              packageId = p.id;
            }}
          >
            {p.name.vi}
          </button>
        {/each}
      </div>
      <div class="mt-4">
        <span class="text-sm">{copy.manualPeople}</span>
        <div class="flex gap-2 mt-1">
          {#each [1, 2, 3, 4, 5, 6, 7, 8] as n (n)}
            <button
              type="button"
              class={people === n ? "roomio-button px-3" : "roomio-button-white px-3"}
              onclick={() => {
                people = n;
              }}
            >
              {n}
            </button>
          {/each}
        </div>
      </div>
      <div class="mt-4">
        <span class="text-sm">{copy.manualAmount}</span>
        <div class="font-medium text-lg mt-1">{money(amount)}</div>
      </div>
      <label class="block text-sm mt-4">
        {copy.noteLabel}
        <textarea class="roomio-input w-full mt-1 min-h-[60px]" bind:value={note}></textarea>
      </label>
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
          disabled={!packageId || busy}
          onclick={create}
        >
          {copy.action.createManual}
        </button>
      </div>
    </div>
  </div>
{/if}