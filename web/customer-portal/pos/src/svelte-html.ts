import type * as CSS from 'csstype';

/** Inline `style` values on native HTML elements. */
export type StyleValue = string | CSS.Properties<string | number> | null | undefined;