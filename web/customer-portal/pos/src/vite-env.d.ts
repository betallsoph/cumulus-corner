/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_POS_API?: string;
  readonly VITE_POS_BUILD: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}