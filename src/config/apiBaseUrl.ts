/**
 * Pure validation for the single frontend API env var: VITE_API_BASE_URL.
 *
 * The value is the backend *origin* only (scheme + host + optional port),
 * e.g. "https://api.example.com" — no "/api" suffix, path, query or
 * credentials. REST (`${origin}/api`) and the SockJS/WebSocket endpoint
 * (`${origin}/chat`) are both derived from it in api.config.ts, so an
 * HTTPS origin also gives WSS transport for the socket upgrade.
 *
 * Production builds fail fast: the variable is required, must use HTTPS,
 * and must not point at localhost / a loopback address. Development and
 * test runs may omit it (defaults to the local backend) or use plain HTTP
 * (e.g. a LAN IP for a real device).
 *
 * This module has no import.meta / DOM dependencies so vite.config.ts can
 * run the same check at build time and unit tests can cover it directly.
 */

export const DEV_API_BASE_URL = "http://localhost:8081";

const LOOPBACK_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "0.0.0.0"]);

function isLoopback(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    LOOPBACK_HOSTNAMES.has(host) ||
    host.endsWith(".localhost") ||
    host.startsWith("127.")
  );
}

/**
 * Resolve and validate VITE_API_BASE_URL.
 *
 * @param rawValue  Raw env value (may be undefined/empty outside production).
 * @param production  True for production builds/runs, where the value is
 *                    required and must be a non-loopback HTTPS origin.
 * @param devFallback Origin to use outside production when rawValue is
 *                    unset. Callers pass it only in development builds so
 *                    no localhost default is baked into production bundles.
 * @returns The normalised origin with no trailing slash.
 * @throws Error with an actionable message when the value is unusable.
 */
export function resolveApiBaseUrl(
  rawValue: string | undefined | null,
  production: boolean,
  devFallback?: string,
): string {
  const value = rawValue?.trim();

  if (!value) {
    if (production) {
      throw new Error(
        "VITE_API_BASE_URL is required for a production build. " +
          "Set it to the HTTPS backend origin (e.g. https://api.example.com, " +
          "without an /api suffix) before building. See .env.example.",
      );
    }
    if (devFallback) return devFallback;
    throw new Error(
      "VITE_API_BASE_URL is not set and no development fallback was provided.",
    );
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(
      `VITE_API_BASE_URL is not a valid URL: "${value}". ` +
        "Set it to the backend origin, e.g. https://api.example.com (no /api suffix).",
    );
  }

  if (url.username || url.password) {
    throw new Error("VITE_API_BASE_URL must not contain credentials.");
  }
  if (url.search || url.hash) {
    throw new Error("VITE_API_BASE_URL must not contain a query string or fragment.");
  }
  if (url.pathname !== "" && url.pathname !== "/") {
    throw new Error(
      `VITE_API_BASE_URL must be the backend origin only, without a path ` +
        `(got "${url.pathname}"). Do not append /api — it is added by the app.`,
    );
  }

  if (production) {
    if (url.protocol !== "https:") {
      throw new Error(
        `VITE_API_BASE_URL must use HTTPS in production (got "${url.protocol}//"). ` +
          "Credentials, chat and location must not travel over plain HTTP.",
      );
    }
    if (isLoopback(url.hostname)) {
      throw new Error(
        `VITE_API_BASE_URL must not point at localhost/loopback in production (got "${url.hostname}"). ` +
          "Set it to the deployed HTTPS backend origin.",
      );
    }
  } else if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(
      `VITE_API_BASE_URL must use http or https (got "${url.protocol}//").`,
    );
  }

  return url.origin;
}
