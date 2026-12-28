import { vi } from "vitest";
import { cachedRequest, invalidateRequestCache } from "./requestCache";

describe("cachedRequest", () => {
  beforeEach(() => invalidateRequestCache());

  it("dedupes concurrent calls and serves within TTL", async () => {
    const loader = vi.fn(async () => 42);
    const [a, b] = await Promise.all([
      cachedRequest("k", 1000, loader),
      cachedRequest("k", 1000, loader),
    ]);
    expect(a).toBe(42); expect(b).toBe(42);
    await cachedRequest("k", 1000, loader);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("refetches after invalidation and never caches failures", async () => {
    const failing = vi.fn(async () => { throw new Error("x"); });
    await expect(cachedRequest("f", 1000, failing)).rejects.toThrow("x");
    await expect(cachedRequest("f", 1000, failing)).rejects.toThrow("x");
    expect(failing).toHaveBeenCalledTimes(2);

    const loader = vi.fn(async () => 1);
    await cachedRequest("people:0", 1000, loader);
    invalidateRequestCache("people:");
    await cachedRequest("people:0", 1000, loader);
    expect(loader).toHaveBeenCalledTimes(2);
  });
});
