import type { PublicBootstrap } from "./api-client";
import type { Locale as CmsLocale } from "./i18n";

export const navigationCopy = {
  nl: { home: "Home", buy: "Boot kopen", sell: "Boot verkopen", yachts: "Jachten", harbors: "Jachthavens", contact: "Contact", faq: "Veelgestelde vragen", login: "Inloggen", signup: "Registreren", dashboard: "Dashboard", recover: "Wachtwoord vergeten", reset: "Wachtwoord herstellen", verify: "E-mail verifiëren", invite: "Uitnodiging accepteren", start: "Start met verkopen", privacy: "Privacybeleid", terms: "Algemene voorwaarden", cookies: "Cookiebeleid", public: "Website", account: "Account", legal: "Juridisch", workspace: "Werkruimte", skip: "Naar inhoud", top: "Terug naar boven", guidance: "Begeleiding bij de aan- en verkoop van pleziervaartuigen." },
  en: { home: "Home", buy: "Buy a boat", sell: "Sell a boat", yachts: "Yachts", harbors: "Marinas", contact: "Contact", faq: "FAQ", login: "Sign in", signup: "Register", dashboard: "Dashboard", recover: "Forgot password", reset: "Reset password", verify: "Verify email", invite: "Accept invitation", start: "Start selling", privacy: "Privacy policy", terms: "Terms of service", cookies: "Cookie policy", public: "Website", account: "Account", legal: "Legal", workspace: "Workspace", skip: "Skip to content", top: "Back to top", guidance: "Guidance when buying and selling pleasure craft." },
  de: { home: "Startseite", buy: "Boot kaufen", sell: "Boot verkaufen", yachts: "Yachten", harbors: "Yachthäfen", contact: "Kontakt", faq: "Häufige Fragen", login: "Anmelden", signup: "Registrieren", dashboard: "Dashboard", recover: "Passwort vergessen", reset: "Passwort zurücksetzen", verify: "E-Mail bestätigen", invite: "Einladung annehmen", start: "Verkauf starten", privacy: "Datenschutz", terms: "Nutzungsbedingungen", cookies: "Cookie-Richtlinie", public: "Website", account: "Konto", legal: "Rechtliches", workspace: "Arbeitsbereich", skip: "Zum Inhalt", top: "Nach oben", guidance: "Begleitung beim Kauf und Verkauf von Freizeitbooten." },
  fr: { home: "Accueil", buy: "Acheter un bateau", sell: "Vendre un bateau", yachts: "Yachts", harbors: "Ports de plaisance", contact: "Contact", faq: "Questions fréquentes", login: "Se connecter", signup: "S’inscrire", dashboard: "Tableau de bord", recover: "Mot de passe oublié", reset: "Réinitialiser le mot de passe", verify: "Vérifier l’e-mail", invite: "Accepter l’invitation", start: "Commencer à vendre", privacy: "Politique de confidentialité", terms: "Conditions générales", cookies: "Politique relative aux cookies", public: "Site web", account: "Compte", legal: "Mentions légales", workspace: "Espace de travail", skip: "Aller au contenu", top: "Retour en haut", guidance: "Accompagnement pour l’achat et la vente de bateaux de plaisance." },
} as const;

export type PublicLink = { href: string; label: string };
export const navigationHeadings = {
  nl: { buy: "Aankopen", sell: "Verkopen", quick: "Snelle links" },
  en: { buy: "Buy", sell: "Sell", quick: "Quick links" },
  de: { buy: "Kaufen", sell: "Verkaufen", quick: "Schnellzugriff" },
  fr: { buy: "Acheter", sell: "Vendre", quick: "Liens rapides" },
} as const;
export function localizedHref(href: string, locale: CmsLocale) {
  return href.replace(/^\/(nl|en|de|fr)(?=\/|$)/, `/${locale}`);
}

export function publicNavigation(locale: CmsLocale) {
  const t = navigationCopy[locale];
  const headings = navigationHeadings[locale];
  const link = (path: string, label: string) => ({ href: `/${locale}${path}`, label });
  return {
    header: [link("/aankopen", headings.buy), link("/verkopen", headings.sell), link("/yachts", t.yachts), link("/harbors", t.harbors), link("/contact", t.contact)],
    account: [link("/auth", t.login), link("/signup", t.signup)],
    footer: [link("/aankopen", t.buy), link("/verkopen", t.sell), link("/yachts", t.yachts), link("/harbors", t.harbors), link("/faq", t.faq), link("/contact", t.contact)],
    legal: [link("/legal/privacy-policy", t.privacy), link("/legal/terms-of-service", t.terms), link("/legal/cookie-policy", t.cookies)],
    help: [link("/forgot-password", t.recover), link("/reset-password", t.reset), link("/verify-email", t.verify), link("/invitations/accept", t.invite), link("/verkopen/start", t.start)],
  };
}

/** Keep essential routes visible even before CMS navigation has been published. */
export function visibleNavigation(bootstrap: PublicBootstrap | undefined, placement: "header" | "account" | "footer" | "legal", locale: CmsLocale): PublicLink[] {
  const defaults = publicNavigation(locale)[placement];
  const result: PublicLink[] = [];
  for (const item of bootstrap?.navigation ?? []) {
    if (item.placement !== placement || !/^\/(?!\/)/.test(item.href) || /[\\\x00-\x20]/.test(item.href)) continue;
    const href = localizedHref(item.href, locale)
      .replace(/^\/(nl|en|de|fr)\/(?:auth\/register|signup\/buyer)\/?$/, "/$1/signup")
      .replace(/^\/(nl|en|de|fr)\/login\/?$/, "/$1/auth");
    if (/^\/(nl|en|de|fr)\/pages(?:[/?#]|$)/.test(href)) continue;
    if (!result.some(link => link.href === href)) result.push({ href, label: item.label ?? item.key });
  }
  for (const item of defaults) {
    if (!result.some(link => link.href === item.href)) result.push(item);
  }
  return result;
}

/** German workspace screens explicitly use the existing English implementation. */
export function languageHref(pathname: string, locale: CmsLocale) {
  const suffix = pathname.replace(/^\/(nl|en|de|fr)(?=\/|$)/, "");
  // Resource details and private flows without translations retain their valid route.
  const shared = /^(?:\/?|\/(?:boot-kopen(?:\/[a-z-]+)?|boot-verkopen(?:\/[a-z-]+){0,2}|motorboot-verkopen|zeiljacht-verkopen|taxatie|actie|verkochte-boten|nieuws|services(?:\/[a-z-]+)?|vestigingen(?:\/[a-z-]+)?|contact\/openingstijden|aankopen|verkopen|yachts|harbors|contact|faq|auth(?:\/register)?|login|signup(?:\/buyer|\/seller)?|forgot-password|reset-password|verify-email|invitations\/accept|verkopen\/start)|\/jachten\/[^/]+|\/legal\/(?:privacy-policy|terms-of-service|cookie-policy))$/;
  if (!shared.test(suffix) && !/^\/dashboard(?:\/|$)/.test(suffix)) return pathname;
  return `/${locale}${suffix === "/" ? "" : suffix}`;
}
