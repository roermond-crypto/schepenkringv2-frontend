"use client";

import { usePathname } from "next/navigation";
import { isUiLocale, pick } from "../i18n";

const words = {
  nl: { close: "Sluiten", cancel: "Annuleren", confirm: "Bevestigen" },
  en: { close: "Close", cancel: "Cancel", confirm: "Confirm" },
  de: { close: "Schließen", cancel: "Abbrechen", confirm: "Bestätigen" },
  fr: { close: "Fermer", cancel: "Annuler", confirm: "Confirmer" },
};

/** Small shared words for UI primitives, in the language of the current URL. */
export function useLocaleText() {
  const segment = usePathname()?.split("/")[1];
  return pick(words, isUiLocale(segment) ? segment : "nl");
}
