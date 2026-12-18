export const prerender = true;
// Dev and preview hydrate via SvelteKit; production is a static shell plus upload.js.
export const csr = import.meta.env.DEV;