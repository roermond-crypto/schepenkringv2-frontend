"use client";

import { useEffect } from "react";

export function PwaRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !window.isSecureContext || !("serviceWorker" in navigator)) return;

    // Let updates activate when all tabs close, so a new release cannot interrupt an active form.
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // The website remains usable if the browser or deployment blocks registration.
    });
  }, []);

  return null;
}
