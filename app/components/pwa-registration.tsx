"use client";

import { useEffect, useRef, useState } from "react";

export function PwaRegistration() {
  const [waiting, setWaiting] = useState<ServiceWorker>();
  const [updating, setUpdating] = useState(false);
  const requested = useRef(false);
  const registration = useRef<ServiceWorkerRegistration>(undefined);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !window.isSecureContext || !("serviceWorker" in navigator)) return;

    let disposed = false;
    const cleanups: (() => void)[] = [];
    const changed = () => {
      if (requested.current) window.location.reload();
      else setWaiting(undefined);
    };
    navigator.serviceWorker.addEventListener("controllerchange", changed);
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then(reg => {
      if (disposed) return;
      registration.current = reg;
      const detect = () => {
        // WebKit may briefly keep the initially activated worker in `waiting`.
        if (reg.waiting?.state === "installed" && navigator.serviceWorker.controller) setWaiting(reg.waiting);
      };
      const installing = () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener("statechange", detect);
        cleanups.push(() => worker.removeEventListener("statechange", detect));
      };
      detect(); installing();
      reg.addEventListener("updatefound", installing);
      cleanups.push(() => reg.removeEventListener("updatefound", installing));
    }).catch(() => { /* Registration is optional; normal browsing remains available. */ });
    const check = () => { if (document.visibilityState === "visible") void registration.current?.update().catch(() => {}); };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => {
      disposed = true;
      navigator.serviceWorker.removeEventListener("controllerchange", changed);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
      cleanups.forEach(cleanup => cleanup());
    };
  }, []);

  if (!waiting) return null;
  const nl = typeof document !== "undefined" && document.documentElement.lang.startsWith("nl");
  return <aside className="pwa-update" aria-label={nl ? "Website-update" : "Website update"}>
    <p role="status">{nl ? "Er is een nieuwe versie. Sla je werk op voordat je herlaadt." : "A new version is available. Save your work before reloading."}</p>
    <button type="button" disabled={updating} onClick={() => {
      requested.current = true; setUpdating(true); waiting.postMessage({ type: "SKIP_WAITING" });
    }}>{updating ? (nl ? "Bezig met bijwerken…" : "Updating…") : (nl ? "Bijwerken en herladen" : "Update and reload")}</button>
    <button type="button" disabled={updating} onClick={() => setWaiting(undefined)}>{nl ? "Later" : "Later"}</button>
  </aside>;
}
