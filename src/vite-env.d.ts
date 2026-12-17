/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}

/** Set by vite.config.ts: the commit and the time of this build. */
declare const __BUILD_COMMIT__: string;
declare const __BUILD_TIME__: string;
