type Entry<T> = { expiresAt: number; promise: Promise<T> };

const cache = new Map<string, Entry<unknown>>();

/**
 * Short-lived in-memory GET cache with in-flight deduplication.
 * Multiple components asking for the same data at once share one
 * request, and tab re-entry within the TTL renders instantly instead
 * of refetching. Only use for idempotent reads; mutations should call
 * invalidateRequestCache() for the affected keys.
 */
export function cachedRequest<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const existing = cache.get(key) as Entry<T> | undefined;
  if (existing && existing.expiresAt > now) return existing.promise;

  const promise = loader();
  cache.set(key, { expiresAt: now + ttlMs, promise });
  // Never cache failures — the next caller should retry immediately.
  promise.catch(() => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
  });
  return promise;
}

export function invalidateRequestCache(prefix?: string): void {
  if (!prefix) { cache.clear(); return; }
  for (const key of [...cache.keys()]) {
    if (key.startsWith(prefix)) cache.delete(key);
  }
}
