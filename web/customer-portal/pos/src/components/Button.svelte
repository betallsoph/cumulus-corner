<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  type Variant = 'primary' | 'secondary' | 'ghost';

  type Props = {
    variant?: Variant;
    block?: boolean;
    class?: string;
    type?: HTMLButtonAttributes['type'];
    children: Snippet;
  } & Omit<HTMLButtonAttributes, 'type' | 'class' | 'children'>;

  let {
    variant = 'primary',
    block = false,
    class: className = '',
    type = 'button',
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

<button {type} class={classes} {...rest}>
  {@render children()}
</button>