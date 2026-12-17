import type { Locale } from "./i18n";
/** Queue for a Quick Start that has no intake yet; once the intake exists its files move to that intake's own queue. */
export const newIntakePhotos = "new";

function photoKey(scope: string) {
  return "photos:" + (/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(scope) ? scope.toUpperCase() : newIntakePhotos);
}

/**
 * Files stay in IndexedDB until the API confirms receipt, including across refreshes and language routes.
 * Every intake (and the one not yet created) has its own queue, so a second intake in the same browser
 * never picks up another intake's pending photos. Passing `files` replaces that scope's queue.
 */
export async function photoDraft(scope: string, files?: File[]): Promise<File[]> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("nauticsecure.quick-start", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("draft");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<File[]>((resolve, reject) => {
      const tx = db.transaction("draft", "readwrite");
      const store = tx.objectStore("draft");
      const key = photoKey(scope);
      let result: File[] = [];
      // The former single per-origin queue ("photos") cannot be attributed to an intake safely: it is
      // only offered to a new intake (never to an existing one) and then removed.
      const legacy = store.get("photos");
      legacy.onsuccess = () => {
        const old: File[] = legacy.result ?? [];
        if (old.length) store.delete("photos");
        if (files) { if (files.length) store.put(files, key); else store.delete(key); result = files; return; }
        const current = store.get(key);
        current.onsuccess = () => {
          result = current.result ?? (key === photoKey(newIntakePhotos) ? old : []);
          if (!current.result && result.length) store.put(result, key);
        };
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

/** Hands the not-yet-created intake's queue over to the intake the server just created. */
export async function movePhotoDraft(intakeId: string, files: File[]) {
  await photoDraft(intakeId, files);
  await photoDraft(newIntakePhotos, []);
}

export type Place = Record<string, string | number | boolean | null>;
export type QuickDraft = {
  seller: { full_name: string; email: string; phone: string; preferred_language: Locale; address?: Place | null };
  boat: { make_or_description: string; model?: string | null; name?: string | null; year?: number | null; type?: string | null; asking_price_minor?: number | null; mooring?: Place | null; notes?: string | null };
  branch_location_id?: string | null;
  version?: number;
};
export type Completion = {
  intake_id: string; complete: boolean; progress: { done: number; total: number; percent: number };
  items: { key: string; group: string; label: string; status: string; count: number | null; required: boolean; confidence: number | null }[];
  draft: QuickDraft | null; setup?: { mandate?: { status?: string } };
  uploads: { status: string; photos: { name: string; sha256: string; status: string; scan_status?: string; error?: string }[] };
};
export const quickDraftKey = "nauticsecure.quick-start.draft";
export function safeJourneyPath(path: string) {
  return /^\/(?:verkopen\/aanmelding|mijn\/zaken|inbox\/zaken)\/[0-9A-HJKMNP-TV-Z]{26}$/i.test(path) ? path : null;
}
export async function fileHash(file: File) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer())), byte => byte.toString(16).padStart(2, "0")).join("");
}
// Retain the key for an uncertain response; changing the payload starts a new attempt.
export function attemptKey(scope: string, fingerprint: string) {
  const previous = JSON.parse(sessionStorage.getItem(scope) ?? "null");
  const attempt = previous?.fingerprint === fingerprint ? previous : { fingerprint, key: crypto.randomUUID() };
  sessionStorage.setItem(scope, JSON.stringify(attempt));
  return attempt.key as string;
}
