/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional. Absent means MapLibre tiles and estimated distances. */
  readonly VITE_GOOGLE_MAPS_API_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
