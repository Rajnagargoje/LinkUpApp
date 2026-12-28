import { describe, expect, it } from "vitest";
import { DEV_API_BASE_URL, resolveApiBaseUrl } from "./apiBaseUrl";

describe("resolveApiBaseUrl — production", () => {
  it("accepts an HTTPS origin and strips a trailing slash", () => {
    expect(resolveApiBaseUrl("https://api.example.com", true)).toBe("https://api.example.com");
    expect(resolveApiBaseUrl("https://api.example.com/", true)).toBe("https://api.example.com");
    expect(resolveApiBaseUrl("  https://api.example.com:8443  ", true)).toBe(
      "https://api.example.com:8443",
    );
  });

  it("fails fast when missing or empty", () => {
    expect(() => resolveApiBaseUrl(undefined, true)).toThrow(/VITE_API_BASE_URL is required/);
    expect(() => resolveApiBaseUrl("", true)).toThrow(/VITE_API_BASE_URL is required/);
    expect(() => resolveApiBaseUrl("   ", true)).toThrow(/VITE_API_BASE_URL is required/);
  });

  it("rejects plain HTTP in production", () => {
    expect(() => resolveApiBaseUrl("http://api.example.com", true)).toThrow(/must use HTTPS/);
  });

  it("rejects localhost and loopback in production, even over HTTPS", () => {
    expect(() => resolveApiBaseUrl("https://localhost:8081", true)).toThrow(/localhost\/loopback/);
    expect(() => resolveApiBaseUrl("https://127.0.0.1:8081", true)).toThrow(/localhost\/loopback/);
    expect(() => resolveApiBaseUrl("http://localhost:8081", true)).toThrow();
  });

  it("rejects paths (including an /api suffix), queries and credentials", () => {
    expect(() => resolveApiBaseUrl("https://api.example.com/api", true)).toThrow(/origin only/);
    expect(() => resolveApiBaseUrl("https://api.example.com?x=1", true)).toThrow(/query/);
    expect(() => resolveApiBaseUrl("https://user:pass@api.example.com", true)).toThrow(
      /credentials/,
    );
  });

  it("rejects non-URL values", () => {
    expect(() => resolveApiBaseUrl("api.example.com", true)).toThrow(/not a valid URL/);
  });
});

describe("resolveApiBaseUrl — development/test", () => {
  it("defaults to the local backend when unset", () => {
    expect(resolveApiBaseUrl(undefined, false, DEV_API_BASE_URL)).toBe(DEV_API_BASE_URL);
    expect(resolveApiBaseUrl("", false, DEV_API_BASE_URL)).toBe("http://localhost:8081");
    expect(() => resolveApiBaseUrl(undefined, false)).toThrow(/no development fallback/);
  });

  it("allows localhost and LAN HTTP for local/device development", () => {
    expect(resolveApiBaseUrl("http://localhost:8081", false)).toBe("http://localhost:8081");
    expect(resolveApiBaseUrl("http://192.168.1.20:8081/", false)).toBe("http://192.168.1.20:8081");
    expect(resolveApiBaseUrl("https://api.example.com", false)).toBe("https://api.example.com");
  });

  it("still rejects malformed values and non-http(s) schemes", () => {
    expect(() => resolveApiBaseUrl("not a url", false)).toThrow(/not a valid URL/);
    expect(() => resolveApiBaseUrl("ftp://api.example.com", false)).toThrow(/http or https/);
    expect(() => resolveApiBaseUrl("http://localhost:8081/api", false)).toThrow(/origin only/);
  });
});
