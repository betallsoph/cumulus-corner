<script lang="ts">
  import type { Prints } from '../api/types.ts';
  import { packageArt } from '../packageTier.ts';

  let { prints, digital, tier }: { prints: Prints; digital: boolean; tier: number } = $props();

  const STRIP = { w: 50, h: 146, photo: { w: 42, h: 29 } };
  const LARGE = { w: 88, h: 128, photo: { w: 76, h: 97 } };

  const art = $derived(packageArt(tier));
  const paper = $derived(prints.shape === 'strip' ? STRIP : LARGE);
  const centerX = $derived(digital ? 74 : 85);
  const many = $derived(prints.count > 2);

  /** Sheets lie like cards in a hand. More sheets sit closer together. */
  const sheets = $derived.by(() => {
    const n = prints.count;
    const spread = prints.shape === 'strip' ? 58 : 46;
    const turn = prints.shape === 'strip' ? 10 : many ? 34 : 14;
    return Array.from({ length: n }, (_, i) => {
      const at = n === 1 ? 0 : i / (n - 1) - 0.5;
      return { x: centerX + at * spread, y: 84 + (many ? Math.abs(at) * 14 : 0), turn: at * turn };
    });
  });
</script>

{#snippet person(x: number, y: number, size: number, shirt: string)}
  <path
    d={`M ${x - size * 1.5} ${y + size * 5} v ${-size * 2.2} a ${size * 1.5} ${size * 1.5} 0 0 1 ${size * 3} 0 v ${size * 2.2} z`}
    class={shirt}
    stroke="black"
    stroke-width="1.5"
  />
  <circle cx={x} cy={y} r={size} fill="white" stroke="black" stroke-width="1.5" />
  <g fill="none" stroke="black" stroke-width={size * 0.2} stroke-linecap="round">
    <path d={`M ${x - size * 0.35} ${y - size * 0.15} v 0.01 M ${x + size * 0.35} ${y - size * 0.15} v 0.01`} />
    <path d={`M ${x - size * 0.4} ${y + size * 0.25} q ${size * 0.4} ${size * 0.4} ${size * 0.8} 0`} />
  </g>
{/snippet}

{#snippet photo(x: number, y: number, w: number, h: number, pose: number)}
  {@const size = Math.min(w / (art.people * 3.1), h / 6)}
  <svg {x} {y} width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
    <rect width={w} height={h} class={art.sky} />
    <g fill="white">
      <circle cx={w * 0.2} cy={h * 0.24} r={h * 0.09} />
      <circle cx={w * 0.31} cy={h * 0.2} r={h * 0.12} />
      <circle cx={w * 0.43} cy={h * 0.25} r={h * 0.08} />
    </g>
    <ellipse cx={w * 0.75} cy={h * 1.02} rx={w * 0.7} ry={h * 0.42} class={art.hill} />
    {#each { length: art.people }, i (i)}
      {@render person(
        (w * (i + 0.5)) / art.people,
        h - size * 3.6 - (((i + pose) % 3) - 0.6) * size * 0.8,
        size,
        art.shirts[(i + pose) % art.shirts.length] ?? '',
      )}
    {/each}
  </svg>
  <rect {x} {y} width={w} height={h} fill="none" stroke="black" stroke-width="1.5" />
{/snippet}

<svg class="pos-pkg-art" viewBox="0 0 170 170" aria-hidden="true">
  {#each sheets as sheet, i (i)}
    <g data-print transform={`translate(${sheet.x} ${sheet.y}) rotate(${sheet.turn}) scale(${many ? 0.84 : 1}) translate(${-paper.w / 2} ${-paper.h / 2})`}>
      <rect x="2" y="2" width={paper.w} height={paper.h} rx="3" fill="black" />
      <rect width={paper.w} height={paper.h} rx="3" fill="white" stroke="black" stroke-width="2" />
      {#if prints.shape === 'strip'}
        {#each { length: 4 }, shot (shot)}
          {@render photo(4, 5 + shot * 33, paper.photo.w, paper.photo.h, shot + i)}
        {/each}
      {:else}
        {@render photo(6, 6, paper.photo.w, paper.photo.h, i)}
      {/if}
    </g>
  {/each}
  {#if digital}
    <g data-phone transform="translate(124 86)">
      <rect x="2" y="2" width="42" height="76" rx="8" fill="black" />
      <rect width="42" height="76" rx="8" fill="white" stroke="black" stroke-width="2" />
      {@render photo(5, 9, 32, 52, 1)}
      <rect x="15" y="66" width="12" height="3" rx="1.5" fill="black" />
    </g>
  {/if}
</svg>
