<script lang="ts">
  import { noteMaxLength } from "../config.ts";
  import { copy } from "../copy.ts";
  import { errorText } from "../errorText.ts";
  import { money } from "../format.ts";
  import { packageTierBgClass } from "../packageTier.ts";
  import type { Catalog, ManualTicketRequest, RepeatOffer } from "../api/types.ts";

  interface Props {
    open: boolean;
    catalog: Catalog | null;
    hasOpenShift: boolean;
    bankOnline: boolean;
    onCheckCode: (code: string) => Promise<RepeatOffer>;
    onCreate: (body: ManualTicketRequest) => Promise<void>;
    onClose: () => void;
  }

  let { open, catalog, hasOpenShift, bankOnline, onCheckCode, onCreate, onClose }: Props = $props();

  let packageId = $state<string | null>(null);
  let people = $state(2);
  let method = $state<"cash" | "bank">("cash");
  let note = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);

  let codeOpen = $state(false);
  let code = $state("");
  let checking = $state(false);
  let codeError = $state<string | null>(null);
  let offer = $state<RepeatOffer | null>(null);

  const pkg = $derived(catalog?.packages.find((p) => p.id === packageId));
  const amount = $derived(pkg ? (offer?.prices[pkg.id] ?? pkg.priceVnd) : 0);
  const blocked = $derived(method === "cash" ? !hasOpenShift : !bankOnline);

  const sortedPackages = $derived(
    catalog ? [...catalog.packages].sort((a, b) => a.tier - b.tier) : [],
  );

  const codeErrors = {
    repeat_code_not_usable: copy.repeatRefused,
    too_many_attempts: copy.repeatLocked,
  };

  /** The price changes only after the server has said yes to this very code. */
  async function typeCode(typed: string) {
    code = typed.replace(/\D/g, "").slice(0, 6);
    offer = null;
    codeError = null;
    checking = code.length === 6;
    if (!checking) return;
    const asked = code;
    try {
      const answer = await onCheckCode(asked);
      if (asked === code) offer = answer;
    } catch (e) {
      if (asked === code) codeError = errorText(e, { ...codeErrors, network: copy.repeatNotChecked });
    } finally {
      if (asked === code) checking = false;
    }
  }

  async function create() {
    if (!packageId) return;
    busy = true;
    error = null;
    try {
      await onCreate({
        packageId,
        people,
        note: note.trim() || null,
        method,
        ...(offer ? { repeatCode: code } : {}),
      });
      onClose();
    } catch (e) {
      error = errorText(e, {
        ...codeErrors,
        payment_offline: copy.manualNoQr,
        conflict: copy.noOpenShiftCash,
      });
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
        <span class="text-sm">{copy.manualMethod}</span>
        <div class="flex gap-2 mt-1">
          {#each ["cash", "bank"] as const as way (way)}
            <button
              type="button"
              class="{method === way ? 'roomio-button' : 'roomio-button-white'} flex-1"
              aria-pressed={method === way}
              data-testid={`manual-method-${way}`}
              onclick={() => {
                method = way;
              }}
            >
              {copy.paymentMethod[way]}
            </button>
          {/each}
        </div>
        {#if blocked}
          <p class="staff-no-shift-msg" data-testid="manual-blocked">
            {method === "cash" ? copy.noOpenShiftCash : copy.bankOff}
          </p>
        {/if}
      </div>
      <div class="mt-4">
        <span class="text-sm">{copy.manualAmount}</span>
        <div class="font-medium text-lg mt-1" data-testid="manual-amount">{money(amount)}</div>
      </div>
      {#if catalog.repeatPercentOff > 0}
        <div class="mt-4">
          {#if codeOpen}
            <label class="block text-sm">
              {copy.repeatLabel}
              <!-- svelte-ignore a11y_autofocus -->
              <input
                type="text"
                inputmode="numeric"
                class="roomio-input w-full mt-1 tabular"
                maxlength="6"
                autocomplete="off"
                autofocus
                value={code}
                oninput={(e) => {
                  void typeCode(e.currentTarget.value);
                  e.currentTarget.value = code;
                }}
                data-testid="manual-repeat-code"
              />
            </label>
            <p
              class="text-sm mt-1 {codeError ? 'text-danger' : ''}"
              role="status"
              data-testid="manual-repeat-state"
            >
              {#if codeError}
                {codeError}
              {:else if checking}
                {copy.repeatChecking}
              {:else if offer}
                {copy.repeatApplied(offer.percentOff)}
              {:else}
                {copy.repeatHint}
              {/if}
            </p>
          {:else}
            <button
              type="button"
              class="roomio-button-white w-full"
              onclick={() => {
                codeOpen = true;
              }}
            >
              {copy.repeatOpen(catalog.repeatPercentOff)}
            </button>
          {/if}
        </div>
      {/if}
      <label class="block text-sm mt-4">
        {copy.noteLabel}
        <textarea
          class="roomio-input w-full mt-1 min-h-[60px]"
          maxlength={noteMaxLength}
          bind:value={note}
        ></textarea>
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
          disabled={!packageId || busy || checking || blocked}
          onclick={create}
        >
          {method === "cash" ? copy.action.createManual : copy.action.createQr}
        </button>
      </div>
    </div>
  </div>
{/if}
