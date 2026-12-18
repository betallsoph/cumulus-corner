<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import type { StyleValue } from '../svelte-html.ts';

  type Variant = 'primary' | 'secondary' | 'ghost';

  type Props = {
    variant?: Variant;
    block?: boolean;
    class?: string;
    type?: HTMLButtonAttributes['type'];
    style?: StyleValue;
    children: Snippet;
  } & Omit<HTMLButtonAttributes, 'type' | 'class' | 'children' | 'style'>;

  let {
    variant = 'primary',
    block = false,
    class: className = '',
    type = 'button',
    style,
    children,
    ...rest
  }: Props = $props();

  const classes = $derived(
    [
      'pos-btn',
      variant === 'primary' ? 'roomio-button bg-blue-200' : '',
      variant === 'secondary' ? 'roomio-button-white pos-btn--secondary' : '',
      variant === 'ghost' ? 'roomio-button-white pos-btn--ghost' : '',
      block ? 'pos-btn--block' : '',
      className,
    ]
      .filter(Boolean)
      .join(' '),
  );
</script>

<button {type} class={classes} {style} {...rest}>
  {@render children()}
</button>