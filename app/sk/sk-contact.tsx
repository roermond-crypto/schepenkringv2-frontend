import { Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import type { Locale } from "../i18n";
import { SkContactForm } from "./sk-contact-form";
import { skBranches, skNews, t } from "./sk-content";
import { skBrand } from "./sk-data";
import { SkContentPage } from "./sk-page";

const copy = {
  nl: { general: "Algemeen", branches: "Of neem direct contact op met een vestiging", day: ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"], branch: "Vestiging", closed: "gesloten", note: "Openingstijden kunnen rond feestdagen afwijken; bel bij twijfel even met de vestiging.", read: "Lees meer" },
  en: { general: "General", branches: "Or contact a location directly", day: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], branch: "Location", closed: "closed", note: "Opening hours may differ around public holidays; if in doubt, call the location.", read: "Read more" },
  de: { general: "Allgemein", branches: "Oder wenden Sie sich direkt an einen Standort", day: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"], branch: "Standort", closed: "geschlossen", note: "An Feiertagen können die Öffnungszeiten abweichen; rufen Sie im Zweifel kurz an.", read: "Weiterlesen" },
  fr: { general: "Général", branches: "Ou contactez directement une agence", day: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"], branch: "Agence", closed: "fermé", note: "Les horaires peuvent varier les jours fériés ; en cas de doute, appelez l’agence.", read: "Lire la suite" },
} as const;

export function ContactPage({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const branches = skBranches.filter(item => item.branch);
  return <SkContentPage pageKey="contact" locale={locale} hideCta afterHero={<section className="sk-section-tight" style={{ paddingTop: 96 }}><div className="sk-wrap sk-split" style={{ alignItems: "start", gap: 48 }}>
    <SkContactForm locale={locale} />
    <div>
      <div className="sk-info" style={{ marginBottom: 24 }}>
        <strong className="sk-h3">{c.general}</strong>
        <a className="sk-link" href={`tel:${skBrand.phone.replace(/[^+\d]/g, "")}`}><Phone size={16} aria-hidden="true" />{skBrand.phone}</a>
        <a className="sk-link" href={`mailto:${skBrand.email}`}><Mail size={16} aria-hidden="true" />{skBrand.email}</a>
      </div>
      <h2 className="sk-h3" style={{ marginBottom: 14 }}>{c.branches}</h2>
      <ul className="sk-loc-list">{branches.map(item => <li key={item.slug}><Link className="sk-loc" style={{ gridTemplateColumns: "72px 1fr" }} href={`/${locale}/vestigingen/${item.slug}`}>
        <span className="sk-loc-thumb" style={{ width: 72, height: 56 }}>{item.card && <img src={item.card} alt="" loading="lazy" />}</span>
        <span><strong>{item.name}</strong><small><MapPin size={12} aria-hidden="true" /> {[item.street, item.city].filter(Boolean).join(", ")}</small>{item.phone && <small><Phone size={12} aria-hidden="true" /> {item.phone}</small>}</span>
      </Link></li>)}</ul>
    </div>
  </div></section>} />;
}

export function HoursPage({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  const branches = skBranches.filter(item => item.branch);
  return <SkContentPage pageKey="contact/openingstijden" locale={locale} afterHero={<section className="sk-section-tight" style={{ paddingTop: 96 }}><div className="sk-wrap">
    <div className="sk-table-scroll"><table className="sk-hours">
      <thead><tr><th scope="col">{c.branch}</th>{c.day.map(day => <th key={day} scope="col">{day}</th>)}</tr></thead>
      <tbody>{branches.map(item => <tr key={item.slug}>
        <td><Link href={`/${locale}/vestigingen/${item.slug}`}>{item.short}</Link></td>
        {days.map(day => { const value = item.hoursTable?.[day]; return <td key={day} className={value ? "sk-num" : "sk-muted"}>{value ? value.replace("-", "–") : item.hoursTable ? c.closed : "—"}</td>; })}
      </tr>)}</tbody>
    </table></div>
    <p className="sk-muted" style={{ marginTop: 14 }}>{c.note}</p>
    <ul className="sk-checks">{branches.filter(item => item.hours).map(item => <li key={item.slug}><span /><div><strong>{item.short}</strong><span>{t(locale, item.hours)}</span></div></li>)}</ul>
  </div></section>} />;
}

export function NewsPage({ locale }: { locale: Locale }) {
  const date = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale === "de" ? "de-DE" : locale === "fr" ? "fr-FR" : "nl-NL", { day: "numeric", month: "long", year: "numeric" });
  return <SkContentPage pageKey="nieuws" locale={locale} afterHero={<section className="sk-section-tight" style={{ paddingTop: 96 }}><div className="sk-wrap">
    <div className="sk-news">{skNews.map(item => <article key={item.slug} lang="nl">
      <div className="sk-news-media">{item.image ? <img src={item.image} alt="" loading="lazy" /> : <img src="/sk/hero-marina-960.webp" alt="" loading="lazy" />}</div>
      <time dateTime={item.date}>{date.format(new Date(item.date))}</time>
      <h3 className="sk-h3">{item.title}</h3>
      {item.excerpt && <p className="sk-muted">{item.excerpt.length > 220 ? item.excerpt.slice(0, 217).trimEnd() + "…" : item.excerpt}</p>}
    </article>)}</div>
  </div></section>} />;
}
