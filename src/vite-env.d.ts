/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_GOOGLE_MAPS_API_KEY?: string
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  readonly VITE_FIREBASE_DB_NAME?: string
  /** App da Meta usado para conectar o WhatsApp (Coexistência) */
  readonly VITE_META_APP_ID?: string
  /** Configuração do Login do Facebook para Empresas (cadastro incorporado) */
  readonly VITE_META_CONFIG_ID?: string
  readonly VITE_META_GRAPH_VERSION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

