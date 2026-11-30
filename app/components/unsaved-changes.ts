"use client";
import { useEffect } from "react";

export function useUnsavedChanges(dirty: boolean, nl = false) {
  useEffect(() => {
    if (!dirty) return;
    const message = nl ? "Je hebt niet-opgeslagen wijzigingen. Pagina verlaten?" : "You have unsaved changes. Leave this page?";
    function unload(event: BeforeUnloadEvent) {event.preventDefault();event.returnValue = "";}
    function click(event: MouseEvent) {
      const target = event.target instanceof Element ? event.target.closest("a[href], [data-leave-form]") : null;
      if (!target || (target instanceof HTMLAnchorElement && (target.target === "_blank" || target.href === window.location.href))) return;
      if (!window.confirm(message)) {event.preventDefault();event.stopImmediatePropagation();}
    }
    type TraverseEvent = Event & {navigationType?:string;canIntercept?:boolean};
    const navigation = (window as unknown as {navigation?:EventTarget}).navigation;
    function traverse(event: Event) {
      const target = event as TraverseEvent;
      if (target.navigationType === "traverse" && target.canIntercept && !window.confirm(message)) event.preventDefault();
    }
    navigation?.addEventListener("navigate", traverse);
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => {window.removeEventListener("beforeunload", unload);document.removeEventListener("click", click, true);navigation?.removeEventListener("navigate", traverse);};
  }, [dirty, nl]);
}
