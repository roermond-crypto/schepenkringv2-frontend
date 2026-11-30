"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { CalendarEvents } from "../calendar";
import { ApiError } from "../api-client";
import { useApi } from "./api-state";
import { useSession } from "./session-workspace";

const subscribe = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => { window.removeEventListener("online", listener); window.removeEventListener("offline", listener); };
};
export const useCalendarOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);

// Keep only the current authenticated window in memory. Never persist private
// appointments to the PWA cache or reuse them after a context/permission change.
export function useCalendarEvents(path: string) {
  const online = useCalendarOnline();
  const { account, revision } = useSession();
  const key = JSON.stringify([path, account.id, account.active_context, account.permission_version, revision]);
  const state = useApi<CalendarEvents>(online ? path : null);
  const snapshot = useRef<{ key: string; result: NonNullable<typeof state.result>; at: string }>(null);
  useEffect(() => {
    if (state.result) snapshot.current = { key, result: state.result, at: new Date().toISOString() };
    else if (state.error instanceof ApiError && [401, 403, 404, 419].includes(state.error.status)) snapshot.current = null;
  }, [state.result, state.error, key]);
  const cached = !online && snapshot.current?.key === key ? snapshot.current : null;
  return { ...state, result: online ? state.result : cached?.result, online, cachedAt: cached?.at };
}
