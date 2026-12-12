import Link from "next/link";
import type { Locale } from "../i18n";
import { skArticles, t } from "./sk-content";

const copy = {
  nl: { read: "Lees verder", news: "Nieuws", blog: "Blog", all: "Alles" },
  en: { read: "Read more", news: "News", blog: "Blog", all: "All" },
  de: { read: "Weiterlesen", news: "News", blog: "Blog", all: "Alle" },
  fr: { read: "Lire la suite", news: "Actualités", blog: "Blog", all: "Tout" },
} as const;

export const articleDate = (locale: Locale, date?: string) => date
  ? new Intl.DateTimeFormat({ nl: "nl-NL", en: "en-GB", de: "de-DE", fr: "fr-FR" }[locale], { day: "numeric", month: "long", year: "numeric" }).format(new Date(date))
  : "";

/** News and blog overview: every article of the old site, newest first, as calm cards. */
export function SkNewsList({ locale, kind }: { locale: Locale; kind?: "nieuws" | "blog" }) {
  const c = copy[locale];
  const items = skArticles(kind);
  return <section className="sk-section-tight"><div className="sk-wrap">
    <nav className="sk-news-tabs" aria-label={c.news}>
      <Link href={`/${locale}/nieuws`} aria-current={kind !== "blog" ? "page" : undefined}>{c.news}</Link>
      <Link href={`/${locale}/blog`} aria-current={kind === "blog" ? "page" : undefined}>{c.blog}</Link>
    </nav>
    <ul className="sk-news-grid">
      {items.map(item => <li key={item.key}>
        <Link href={`/${locale}/${item.key}`} className="sk-news-card">
          <span className="sk-news-photo"><img src={item.image ?? "/sk/hero-marina.webp"} alt="" loading="lazy" fetchPriority="low" decoding="async" /></span>
          <time dateTime={item.date}>{articleDate(locale, item.date)}</time>
          <strong>{t(locale, item.title)}</strong>
          <span className="sk-news-excerpt">{t(locale, item.intro)}</span>
          <span className="sk-news-more">{c.read} →</span>
        </Link>
      </li>)}
    </ul>
  </div></section>;
}
