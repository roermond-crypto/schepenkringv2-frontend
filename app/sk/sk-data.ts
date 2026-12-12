// Generated from the schepenkring.nl content export (scripts: scratchpad sk-convert.py). Edit the JSON/CMS, not by hand.
import type { L } from "./sk-nav";

export const skBrand = {
  name: "Schepenkring",
  phone: "+31 (0)320 711340",
  email: "info@schepenkring.nl",
  hours: {"nl": "De actiefste jachtmakelaar van Nederland", "en": "The most active yacht broker in the Netherlands", "de": "Der aktivste Yachtmakler der Niederlande", "fr": "Le courtier en yachts le plus actif des Pays-Bas"} as L,
  taglines: [{"nl": "De actiefste jachtmakelaar van Nederland", "en": "The most active yacht broker in the Netherlands", "de": "Der aktivste Yachtmakler der Niederlande", "fr": "Le courtier en yachts le plus actif des Pays-Bas"}, {"nl": "Wij verkopen uw boot", "en": "We sell your boat", "de": "Wir verkaufen Ihr Boot", "fr": "Nous vendons votre bateau"}, {"nl": "Daar vaart u wel bij", "en": "Plain sailing with Schepenkring", "de": "Damit fahren Sie gut", "fr": "Avec nous, vous naviguez en toute sérénité"}] as L[],
  description: {"nl": "Schepenkring is een landelijke vereniging van zelfstandige jachtmakelaars, gespecialiseerd in de aan- en verkoop van zeilboten, motorboten en andere pleziervaartuigen in Nederland.", "en": "Schepenkring is a nationwide association of independent yacht brokers specialising in the purchase and sale of sailing yachts, motor boats and other pleasure craft in the Netherlands.", "de": "Schepenkring ist ein landesweiter Verbund unabhängiger Yachtmakler, spezialisiert auf den An- und Verkauf von Segelyachten, Motorbooten und anderen Sportbooten in den Niederlanden.", "fr": "Schepenkring est une association nationale de courtiers en yachts indépendants, spécialisée dans l'achat et la vente de voiliers, de bateaux à moteur et d'autres bateaux de plaisance aux Pays-Bas."} as L,
  facebook: "https://www.facebook.com/SchepenkringJachtmakelaars",
  youtube: "https://www.youtube.com/channel/UCrL66HrE1qsoSsq9s9uItlg/videos",
};

export type SkLocation = { slug: string; branch: boolean; name: string; short: string; marina: string | null; street: string | null; postcode: string | null; city: string | null; phone: string | null; email: string | null; lat: number | null; lng: number | null; card: string | null; hours: L | null };
/** The seven branches with a sales harbour (the association has its own page but no harbour). */
export const skAll: SkLocation[] = [
 {
  "slug": "jachtmakelaardij-lelystad",
  "branch": true,
  "name": "Schepenkring Lelystad",
  "short": "Lelystad",
  "marina": "DEKO Marina",
  "street": "Parkhaven 3",
  "postcode": "8242 PE",
  "city": "Lelystad",
  "phone": "+31 (0)320 711340",
  "email": "lelystad@schepenkring.nl",
  "lat": 52.5326309,
  "lng": 5.441987,
  "card": "/sk/site/loc-lelystad-card.webp",
  "hours": {
   "nl": "Maandag t/m zaterdag 9.00–17.00 uur. Zondag en woensdag gesloten.",
   "en": "Monday to Saturday 9:00–17:00. Closed on Sunday and Wednesday.",
   "de": "Montag bis Samstag 9:00–17:00 Uhr. Sonntag und Mittwoch geschlossen.",
   "fr": "Du lundi au samedi de 9 h à 17 h. Fermé le dimanche et le mercredi."
  }
 },
 {
  "slug": "jachtmakelaardij-gelderland",
  "branch": true,
  "name": "Schepenkring Gelderland",
  "short": "Gelderland",
  "marina": "Jachthaven 't Eiland",
  "street": "De Muggenwaard 16",
  "postcode": "6988 BX",
  "city": "Lathum",
  "phone": "+31 (0)313 631620",
  "email": "lathum@schepenkring.nl",
  "lat": 51.9891316,
  "lng": 6.0503508,
  "card": "/sk/site/harbour-gelderland-card.webp",
  "hours": {
   "nl": "Maandag t/m zaterdag 9.00–17.00 uur. Zondag op afspraak. Woensdag gesloten.",
   "en": "Monday to Saturday 9:00–17:00. Sunday by appointment. Closed on Wednesday.",
   "de": "Montag bis Samstag 9:00–17:00 Uhr. Sonntag nach Vereinbarung. Mittwoch geschlossen.",
   "fr": "Du lundi au samedi de 9 h à 17 h. Dimanche sur rendez-vous. Fermé le mercredi."
  }
 },
 {
  "slug": "jachtmakelaardij-limburg",
  "branch": true,
  "name": "Schepenkring Roermond",
  "short": "Roermond",
  "marina": "Krekelberg Nautic",
  "street": "Hertenerweg 2",
  "postcode": "6049 AA",
  "city": "Herten (Roermond)",
  "phone": "+31 (0)475 315661",
  "email": "roermond@schepenkring.nl",
  "lat": 51.1862018,
  "lng": 5.9706799,
  "card": "/sk/site/loc-roermond-card.webp",
  "hours": {
   "nl": "Maandag t/m zondag 10.00–17.00 uur. Woensdag gesloten.",
   "en": "Monday to Sunday 10:00–17:00. Closed on Wednesday.",
   "de": "Montag bis Sonntag 10:00–17:00 Uhr. Mittwoch geschlossen.",
   "fr": "Du lundi au dimanche de 10 h à 17 h. Fermé le mercredi."
  }
 },
 {
  "slug": "jachtmakelaardij-zeeland",
  "branch": true,
  "name": "Schepenkring Kortgene",
  "short": "Kortgene",
  "marina": "Delta Marina",
  "street": "Veerdam 3",
  "postcode": "4484 NV",
  "city": "Kortgene",
  "phone": "+31 (0)113 307178",
  "email": "kortgene@schepenkring.nl",
  "lat": 51.5528832,
  "lng": 3.8097001,
  "card": "/sk/site/loc-kortgene-card.webp",
  "hours": {
   "nl": "Dinsdag t/m zaterdag 9.00–17.00 uur. November t/m februari: zaterdag 10.00–15.00 uur. Zondag en maandag gesloten.",
   "en": "Tuesday to Saturday 9:00–17:00. November to February: Saturday 10:00–15:00. Closed on Sunday and Monday.",
   "de": "Dienstag bis Samstag 9:00–17:00 Uhr. November bis Februar: Samstag 10:00–15:00 Uhr. Sonntag und Montag geschlossen.",
   "fr": "Du mardi au samedi de 9 h à 17 h. De novembre à février : samedi de 10 h à 15 h. Fermé le dimanche et le lundi."
  }
 },
 {
  "slug": "jachtmakelaardij-randmeren",
  "branch": true,
  "name": "Schepenkring De Randmeren",
  "short": "Randmeren",
  "marina": "Jachthaven Flevostrand (Molecaten Park Flevostrand)",
  "street": "Strandweg 1",
  "postcode": "8256 RZ",
  "city": "Biddinghuizen",
  "phone": "+31 (0)320 322 199",
  "email": "randmeren@schepenkring.nl",
  "lat": 52.3844569,
  "lng": 5.6278032,
  "card": "/sk/site/loc-randmeren-card.webp",
  "hours": {
   "nl": "April t/m oktober: dinsdag t/m zondag 9.00–17.00 uur, maandag gesloten (behalve in schoolvakanties). Oktober t/m maart: dinsdag t/m zaterdag 10.00–16.00 uur.",
   "en": "April to October: Tuesday to Sunday 9:00–17:00, closed on Monday (except during school holidays). October to March: Tuesday to Saturday 10:00–16:00.",
   "de": "April bis Oktober: Dienstag bis Sonntag 9:00–17:00 Uhr, montags geschlossen (außer in den Schulferien). Oktober bis März: Dienstag bis Samstag 10:00–16:00 Uhr.",
   "fr": "D’avril à octobre : du mardi au dimanche de 9 h à 17 h, fermé le lundi (sauf vacances scolaires). D’octobre à mars : du mardi au samedi de 10 h à 16 h."
  }
 },
 {
  "slug": "jachtmakelaardij-dordrecht",
  "branch": true,
  "name": "Schepenkring Dordrecht",
  "short": "Dordrecht",
  "marina": "Jachthaven Westergoot",
  "street": "Baanhoekweg 1b",
  "postcode": "3313 LA",
  "city": "Dordrecht",
  "phone": "+31 (0)78 6165201",
  "email": "dordrecht@schepenkring.nl",
  "lat": 51.8142837,
  "lng": 4.7245519,
  "card": "/sk/site/loc-dordrecht-card.webp",
  "hours": {
   "nl": "7 dagen per week geopend van 8.30 tot 17.00 uur.",
   "en": "Open 7 days a week from 8:30 to 17:00.",
   "de": "7 Tage die Woche von 8:30 bis 17:00 Uhr geöffnet.",
   "fr": "Ouvert 7 jours sur 7 de 8 h 30 à 17 h."
  }
 },
 {
  "slug": "jachtmakelaardij-heeg",
  "branch": true,
  "name": "Schepenkring Heeg",
  "short": "Heeg",
  "marina": "Ottenhome Heeg (Jachthaven Heeg)",
  "street": "Draei 3",
  "postcode": "8621 CZ",
  "city": "Heeg",
  "phone": "+31 (0)515 442898",
  "email": "heeg@schepenkring.nl",
  "lat": 52.9768589,
  "lng": 5.6136901,
  "card": "/sk/site/loc-heeg-card.webp",
  "hours": {
   "nl": "Maandag t/m zondag 9.00–17.00 uur, vrijdag tot 21.00 uur.",
   "en": "Monday to Sunday 9:00–17:00, Friday until 21:00.",
   "de": "Montag bis Sonntag 9:00–17:00 Uhr, freitags bis 21:00 Uhr.",
   "fr": "Du lundi au dimanche de 9 h à 17 h, le vendredi jusqu'à 21 h."
  }
 },
 {
  "slug": "vereniging-schepenkring",
  "branch": false,
  "name": "Vereniging Schepenkring Yachtbrokers",
  "short": "Vereniging",
  "marina": null,
  "street": "Parkhaven 3",
  "postcode": "8242 PE",
  "city": "Lelystad",
  "phone": "+31 (0)320 711340",
  "email": "lelystad@schepenkring.nl",
  "lat": 52.5326309,
  "lng": 5.441987,
  "card": "/sk/site/loc-vereniging-card.webp",
  "hours": null
 }
];
export const skLocations = skAll.filter(item => item.branch);

/** Dutch notation "+31 (0)320 711340" -> dialable "tel:+31320711340" (the trunk 0 must go after the country code). */
/**
 * Mobile-weight image variants generated next to the originals in public/sk (cwebp): 128 px thumbnails for the round
 * office avatars, 480 px renditions of every *-960.webp photo, and the logo as 240/466 px WebP instead of the 700 px PNGs.
 */
export const avatarSrc = (src: string) => /^\/sk\/site\/[^/]+-card\.webp$/.test(src) ? src.replace(/\.webp$/, "-128.webp") : src;
export const photoSrcSet = (src: string) => /^\/sk\/[^/]+-960\.webp$/.test(src) ? `${src.replace(/-960\.webp$/, "-480.webp")} 480w, ${src} 960w` : undefined;
export const skLogo = { dark: { src: "/sk/logo-240.webp", srcSet: "/sk/logo-240.webp 240w, /sk/logo-466.webp 466w" }, light: { src: "/sk/logo-light-240.webp", srcSet: "/sk/logo-light-240.webp 240w, /sk/logo-light-466.webp 466w" } };
export const telHref = (phone: string) => "tel:" + phone.replace(/\(0\)/g, "").replace(/[^+\d]/g, "");

export const skFooterCopy = {
  nl: { about: "Schepenkring is een landelijke vereniging van zelfstandige jachtmakelaars met eigen verkoophavens in heel Nederland.", members: "Lidmaatschappen", rights: "Alle rechten voorbehouden", legal: "Juridisch", privacy: "Privacy", terms: "Voorwaarden", cookies: "Cookies" },
  en: { about: "Schepenkring is a nationwide association of independent yacht brokers with their own sales harbours throughout the Netherlands.", members: "Memberships", rights: "All rights reserved", legal: "Legal", privacy: "Privacy", terms: "Terms", cookies: "Cookies" },
  de: { about: "Schepenkring ist ein landesweiter Verbund unabhängiger Yachtmakler mit eigenen Verkaufshäfen in den ganzen Niederlanden.", members: "Mitgliedschaften", rights: "Alle Rechte vorbehalten", legal: "Rechtliches", privacy: "Datenschutz", terms: "Bedingungen", cookies: "Cookies" },
  fr: { about: "Schepenkring est une association nationale de courtiers en yachts indépendants disposant de leurs propres ports de vente aux Pays-Bas.", members: "Adhésions", rights: "Tous droits réservés", legal: "Mentions légales", privacy: "Confidentialité", terms: "Conditions", cookies: "Cookies" },
} as const;
