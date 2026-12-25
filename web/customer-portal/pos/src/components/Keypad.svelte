<script lang="ts">
  import { t, type Lang } from '../i18n.ts';

  let {
    lang,
    label,
    onDigit,
    onDelete,
    onClear,
  }: {
    lang: Lang;
    label: string;
    onDigit: (digit: string) => void;
    onDelete: () => void;
    onClear: () => void;
  } = $props();

  const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

  const keypadClearStyle = {
    boxSizing: 'border-box' as const,
    width: '100%',
    minWidth: 0,
    whiteSpace: 'nowrap' as const,
    paddingInline: 6,
  };
</script>

<div class="pos-keypad" role="group" aria-label={label}>
  {#each DIGITS as d (d)}
    <button
      type="button"
      class="pos-keypad__key roomio-button-white pos-btn tabular"
      onclick={() => onDigit(d)}
    >
      {d}
    </button>
  {/each}
  <button
    type="button"
    class="pos-keypad__key roomio-button-white pos-btn"
    style={keypadClearStyle}
    onclick={onClear}
  >
    {t(lang, 'keypad.clear')}
  </button>
  <button
    type="button"
    class="pos-keypad__key roomio-button-white pos-btn tabular"
    onclick={() => onDigit('0')}
  >
    0
  </button>
  <button type="button" class="pos-keypad__key roomio-button-white pos-btn" onclick={onDelete}>
    {t(lang, 'keypad.delete')}
  </button>
</div>