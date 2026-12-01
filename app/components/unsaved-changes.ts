"use client";
import { useEffect } from "react";
import { isUiLocale, translate, type Locale } from "../i18n";

const leaveMessage = { nl: "Je hebt niet-opgeslagen wijzigingen. Pagina verlaten?", en: "You have unsaved changes. Leave this page?", de: "Sie haben nicht gespeicherte Änderungen. Seite verlassen?", fr: "Vous avez des modifications non enregistrées. Quitter la page ?" };

/** Language of the current page: an explicit locale wins, otherwise the URL's locale segment. */
function pageLocale(hint?: boolean | Locale): Locale {
  if (isUiLocale(hint)) return hint;
  const segment = typeof window === "undefined" ? undefined : window.location.pathname.split("/")[1];
  if (isUiLocale(segment)) return segment;
  return hint ? "nl" : "en";
}

/**
 * Guards against losing edits: browser unload, in-app links, elements marked
 * `data-leave-form` and browser back/forward all ask for confirmation while `dirty`.
 * The second argument may be a locale or the legacy "is Dutch" boolean.
 */
export function useUnsavedChanges(dirty: boolean, language?: boolean | Locale) {
  useEffect(() => {
    if (!dirty) return;
    const message = translate(pageLocale(language), leaveMessage);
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
  }, [dirty, language]);
}
