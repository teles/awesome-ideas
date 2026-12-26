/// <reference types="msw/vite/client" />
interface ImportMetaEnv {
  /** Endereço da API de votos. Sem ele, o site sai sem votação. */
  readonly PUBLIC_API_URL?: string;
  readonly PUBLIC_MOCK?: string;
}
