import type { Cache } from 'cache-manager';

export async function safeCacheGet<T>(cache: Cache | undefined, key: string): Promise<T | undefined> {
  if (!cache) return undefined;
  try {
    return (await cache.get<T>(key)) ?? undefined;
  } catch {
    return undefined;
  }
}

export async function safeCacheSet<T>(
  cache: Cache | undefined,
  key: string,
  value: T,
  ttlSeconds: number,
): Promise<void> {
  if (!cache) return;
  try {
    await cache.set(key, value, ttlSeconds);
  } catch {
    // Gracefully ignore Redis errors
  }
}

export async function safeCacheDel(cache: Cache | undefined, key: string): Promise<void> {
  if (!cache) return;
  try {
    await cache.del(key);
  } catch {
    // Gracefully ignore Redis errors
  }
}

export async function getCacheVersion(cache: Cache | undefined, namespace: string): Promise<number> {
  const ver = await safeCacheGet<number>(cache, `cache:${namespace}:version`);
  return typeof ver === 'number' && Number.isFinite(ver) ? ver : 1;
}

export async function bumpCacheVersion(cache: Cache | undefined, namespace: string): Promise<void> {
  const current = await getCacheVersion(cache, namespace);
  await safeCacheSet(cache, `cache:${namespace}:version`, current + 1, 86400 * 30);
}
