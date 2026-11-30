import type { Locale } from "../i18n";

/**
 * Shown on workspace pages whose body text is not yet translated into German,
 * so mixed languages are explained instead of silent. Remove per page once translated.
 */
export function PendingTranslationNotice({ locale }: { locale: Locale }) {
  if (locale !== "de") return null;
  return <p role="note" lang="de" className="cms-translation-note">Dieser Bereich wird gerade übersetzt. Einige Texte erscheinen noch auf Englisch.</p>;
}
