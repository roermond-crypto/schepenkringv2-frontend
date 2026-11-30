"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { RefreshCw } from "lucide-react";
import { translate, translator, type Locale } from "../i18n";

let pending = 0;
const subscribers = new Set<() => void>();
const subscribe = (listener: () => void) => { subscribers.add(listener); return () => { subscribers.delete(listener); }; };
const emit = () => subscribers.forEach(listener => listener());
export const dashboardRefreshEvent = "nauticsecure.dashboard.refresh";

export function trackDashboardRequest() {
  pending += 1;
  emit();
  let finished = false;
  return () => { if (!finished) { finished = true; pending = Math.max(0, pending - 1); emit(); } };
}

export function useDashboardPending() { return useSyncExternalStore(subscribe, () => pending > 0, () => false); }
export function refreshDashboard() { window.dispatchEvent(new Event(dashboardRefreshEvent)); }

export function RefreshButton({ onRefresh = refreshDashboard, label, locale = "en", iconOnly = false }: {
  onRefresh?: () => void | Promise<void>;
  label?: string;
  locale?: Locale;
  iconOnly?: boolean;
}) {
  const pending = useDashboardPending();
  const [animating, setAnimating] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const busy = pending || animating;
  const t = translator(locale);
  const failed = t({nl: "Vernieuwen mislukt.", en: "Refresh failed. Please try again.", de: "Aktualisierung fehlgeschlagen. Bitte erneut versuchen."});
  const text = busy ? t({nl: "Vernieuwen…", en: "Refreshing…", de: "Wird aktualisiert…"}) : label ?? t({nl: "Vernieuwen", en: "Refresh", de: "Aktualisieren"});
  return <span className="dashboard-refresh-control"><button type="button" className={`dashboard-refresh-button${iconOnly ? " dashboard-refresh-icon" : ""}`}
    aria-label={iconOnly ? t({nl: "Dashboard vernieuwen", en: "Refresh dashboard", de: "Dashboard aktualisieren"}) : text}
    aria-busy={busy} disabled={busy} data-refreshing={busy}
    onClick={() => {
      setAnimating(true); setError("");
      try { Promise.resolve(onRefresh()).catch(() => setError(failed)); }
      catch { setError(failed); }
      timer.current = setTimeout(() => setAnimating(false), 600);
    }}><RefreshCw size={16} aria-hidden="true" />{!iconOnly && <span>{text}</span>}</button>{error && <small role="alert">{error}</small>}</span>;
}

export function DashboardLoadingIndicator({ locale }: { locale: Locale }) {
  const busy = useDashboardPending();
  return <><span className="dashboard-connection" role="status" aria-live="polite" data-loading={busy}><i />{translate(locale, busy ? {nl: "Bijwerken", en: "Updating", de: "Wird aktualisiert"} : {nl: "Werkruimte gereed", en: "Workspace ready", de: "Arbeitsbereich bereit"})}</span>{busy && <span className="dashboard-load-progress" aria-hidden="true"><i /></span>}</>;
}
