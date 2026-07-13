/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CLIENT_KUDOS_CONTRACT_ID?: string;
  readonly VITE_KUDOS_BADGE_CONTRACT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}