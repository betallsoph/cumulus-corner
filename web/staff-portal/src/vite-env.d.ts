/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_STAFF_API?: string;
  readonly VITE_PRINT_API?: string;
  readonly VITE_STAFF_BUILD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}