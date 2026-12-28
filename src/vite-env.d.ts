/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Backend origin only (no /api suffix), e.g. https://api.example.com.
   * Required (HTTPS, non-localhost) for production builds; optional in
   * development, where it defaults to http://localhost:8081.
   * See .env.example and src/config/apiBaseUrl.ts.
   */
  readonly VITE_API_BASE_URL?: string;
}
