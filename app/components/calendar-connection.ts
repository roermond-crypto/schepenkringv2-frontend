"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CalendarEvents } from "../calendar";
import { ApiError } from "../api-client";
import { useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { clearOfflineStore, readOffline, removeOffline, writeOffline } from "../offline-store";

const subscribe = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => { window.removeEventListener("online", listener); window.removeEventListener("offline", listener); };
};
export const useCalendarOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);

// Offline agenda: the last loaded periods (max 6, 72 hours) are kept on this device per account, context and
// permission version, so a reload or remount while offline still shows them read-only. Private notes and delivery
// details are stripped before saving; access errors and sign-out clear the store.
type Snapshot = { key: string; result: { data: CalendarEvents }; at: string };
const snapshotTtl = 72 * 3600 * 1000;
const maxPeriods = 6;
const publicView = (result: { data: CalendarEvents }): { data: CalendarEvents } => ({ data: {
  ...result.data,
  events: result.data.events.map(({ notes_private: _notes, email_deliveries: _deliveries, ...event }) => ({ ...event, notes_private: null })),
} });

export function useCalendarEvents(path: string) {
  const online = useCalendarOnline();
  const { account, revision } = useSession();
  const key = JSON.stringify([path, account.id, account.active_context, account.permission_version]);
  const store = "agenda:" + account.id;
  const state = useApi<CalendarEvents>(online ? path : null);
  const snapshot = useRef<Snapshot>(null);
  const [saved, setSaved] = useState<Snapshot[]>([]);
  useEffect(() => {
    clearOfflineStore(account.id);
    setSaved(readOffline<Snapshot[]>(store, account.id) ?? []);
  }, [store, account.id, revision]);
  useEffect(() => {
    if (state.result) {
      const next = { key, result: publicView(state.result), at: new Date().toISOString() };
      snapshot.current = next;
      const periods = [next, ...(readOffline<Snapshot[]>(store, account.id) ?? []).filter(entry => entry.key !== key)].slice(0, maxPeriods);
      writeOffline(store, account.id, periods, snapshotTtl);
      setSaved(periods);
    } else if (state.error instanceof ApiError && [401, 403, 404, 419].includes(state.error.status)) {
      snapshot.current = null;
      removeOffline(store);
      setSaved([]);
    }
  }, [state.result, state.error, key, store, account.id]);
  const cached = online ? null : snapshot.current?.key === key ? snapshot.current : saved.find(entry => entry.key === key) ?? null;
  return { ...state, result: online ? state.result : cached?.result, online, cachedAt: cached?.at };
}
