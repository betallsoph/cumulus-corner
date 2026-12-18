<script lang="ts">
  import { onMount } from 'svelte';

  let {
    maxPeople,
    people,
    onSelectPeople,
    'aria-labelledby': ariaLabelledBy,
  }: {
    maxPeople: number;
    people: number | null;
    onSelectPeople: (n: number) => void;
    'aria-labelledby': string;
  } = $props();

  let controlEl = $state<HTMLDivElement | null>(null);
  let optionEls = $state<Array<HTMLButtonElement | null>>([]);
  let controlPulse = $state(false);
  let indicatorReady = $state(false);

  function segmentedColumnClass(n: number): string {
    if (n === 8) return 'segmented-control-8';
    if (n === 4) return 'segmented-control-4';
    if (n === 2) return 'segmented-control-2';
    return '';
  }

  function activeOption(): HTMLButtonElement | null {
    if (people == null || people < 1 || people > maxPeople) return null;
    return optionEls[people - 1] ?? null;
  }

  async function updateSegmentedIndicator() {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });

    const control = controlEl;
    const activeButton = activeOption();
    if (!control || !activeButton) return;

    if (activeButton.offsetParent === control) {
      control.style.setProperty('--segmented-x', `${activeButton.offsetLeft}px`);
      control.style.setProperty('--segmented-w', `${activeButton.offsetWidth}px`);
    } else {
      const track = control.getBoundingClientRect();
      const btn = activeButton.getBoundingClientRect();
      const x = btn.left - track.left - control.clientLeft;
      control.style.setProperty('--segmented-x', `${x}px`);
      control.style.setProperty('--segmented-w', `${btn.width}px`);
    }

    if (!indicatorReady) {
      void control.offsetWidth;
      requestAnimationFrame(() => {
        indicatorReady = true;
      });
    }
  }

  function handleControlPulseEnd(event: AnimationEvent) {
    if (event.animationName === 'segmented-control-pulse') {
      controlPulse = false;
    }
  }

  function selectPeople(n: number) {
    if (n !== people) controlPulse = true;
    onSelectPeople(n);
  }

  const columnClass = $derived(segmentedColumnClass(maxPeople));
  const needsInlineGrid = $derived(columnClass === '');

  $effect(() => {
    void people;
    void maxPeople;
    void updateSegmentedIndicator();
  });

  onMount(() => {
    const onResize = () => {
      void updateSegmentedIndicator();
    };
    window.addEventListener('resize', onResize);
    void updateSegmentedIndicator();

    const control = controlEl;
    let observer: ResizeObserver | undefined;
    if (control) {
      observer = new ResizeObserver(() => {
        void updateSegmentedIndicator();
      });
      observer.observe(control);
    }

    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  });
</script>

<div
  bind:this={controlEl}
  class={[
    'segmented-control',
    'pos-people__grid',
    'w-full',
    columnClass,
    controlPulse ? 'segmented-control-pulse' : '',
  ]
    .filter(Boolean)
    .join(' ')}
  role="tablist"
  aria-labelledby={ariaLabelledBy}
  onanimationend={handleControlPulseEnd}
  style={needsInlineGrid
    ? `grid-template-columns: repeat(${maxPeople}, minmax(0, 1fr))`
    : undefined}
>
  <div
    class={[
      'segmented-control-indicator',
      indicatorReady
        ? 'segmented-control-indicator--ready'
        : 'segmented-control-indicator--unready',
    ].join(' ')}
    aria-hidden="true"
  ></div>
  {#each Array.from({ length: maxPeople }, (_, i) => i + 1) as n (n)}
    {@const selected = people === n}
    <button
      bind:this={optionEls[n - 1]}
      type="button"
      role="tab"
      aria-selected={selected}
      class="segmented-control-option pos-people__btn tabular{selected ? ' pos-people__btn--on' : ''}"
      onclick={() => selectPeople(n)}
    >
      <span class="segmented-control-option-label">{n}</span>
    </button>
  {/each}
</div>