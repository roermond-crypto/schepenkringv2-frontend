/**
 * Small, account-scoped device storage for offline work that must survive a reload: the last loaded agenda
 * periods and unsent viewing-request drafts. Entries carry the owning account and an expiry; anything for another
 * account or past its expiry is removed on read, and sign-out clears the whole store. Callers store only what the
 * offline screen needs (no private notes, delivery details or tokens).
 */
const prefix = "ns.offline.v1:";

type Entry<T> = { account: string; value: T; expires_at: number };

const storage = () => { try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; } };

export function readOffline<T>(name: string, account: string | number): T | undefined {
  const store = storage();
  if (!store) return undefined;
  try {
    const raw = store.getItem(prefix + name);
    if (!raw) return undefined;
    const entry = JSON.parse(raw) as Entry<T>;
    if (entry.account !== String(account) || !(entry.expires_at > Date.now())) { store.removeItem(prefix + name); return undefined; }
    return entry.value;
  } catch { store.removeItem(prefix + name); return undefined; }
}

export function writeOffline<T>(name: string, account: string | number, value: T, ttlMs: number) {
  const store = storage();
  if (!store) return;
  const entry: Entry<T> = { account: String(account), value, expires_at: Date.now() + ttlMs };
  try { store.setItem(prefix + name, JSON.stringify(entry)); } catch { /* Storage full or disabled: the screen keeps working in memory. */ }
}

export function removeOffline(name: string) {
  try { storage()?.removeItem(prefix + name); } catch { /* Storage disabled. */ }
}

/** Removes every offline entry (sign-out), or only entries that belong to another account than `keepAccount`. */
export function clearOfflineStore(keepAccount?: string | number) {
  const store = storage();
  if (!store) return;
  try {
    for (const key of Object.keys(store)) {
      if (!key.startsWith(prefix)) continue;
      if (keepAccount !== undefined) {
        try { if ((JSON.parse(store.getItem(key) ?? "null") as Entry<unknown> | null)?.account === String(keepAccount)) continue; } catch { /* Corrupt entry: remove. */ }
      }
      store.removeItem(key);
    }
  } catch { /* Storage disabled. */ }
}
