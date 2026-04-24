const store = {};

export function setCache(key, data, ttlMs = 300_000) {
  store[key] = { data, expiresAt: Date.now() + ttlMs };
}

export function getCache(key) {
  const entry = store[key];
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    delete store[key];
    return null;
  }
  return entry.data;
}

export function clearCache(key) {
  delete store[key];
}

export function clearAllCache() {
  Object.keys(store).forEach((k) => delete store[k]);
}
