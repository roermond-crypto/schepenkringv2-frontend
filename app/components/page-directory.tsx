import Link from "next/link";
import type { CmsLocale } from "../cms";
import { navigationCopy, publicNavigation } from "../public-navigation";
import "../page-directory.css";

export function PageDirectory({ locale }: { locale: CmsLocale }) {
  const t = navigationCopy[locale];
  const navigation = publicNavigation(locale);
  const workspaceLocale = locale === "de" ? "en" : locale;
  const workspace = [
    ["", t.dashboard], ["/yachts", t.yachts],
    ["/sales", locale === "nl" ? "Verkoop" : locale === "de" ? "Verkäufe" : "Sales"],
    ["/planning", locale === "de" ? "Planung" : "Planning"],
    ["/messages", locale === "nl" ? "Berichten" : locale === "de" ? "Nachrichten" : "Messages"],
    ["/account/security", locale === "nl" ? "Accountbeveiliging" : locale === "de" ? "Kontosicherheit" : "Account security"],
  ].map(([path, label]) => ({ href: `/${workspaceLocale}/dashboard${path}`, label }));
  const groups = [
    { title: t.public, links: navigation.footer.filter(link => !link.href.endsWith("/pages")) },
    { title: t.account, links: [...navigation.account, ...navigation.help] },
    { title: t.workspace, links: workspace, description: t.protected },
    { title: t.legal, links: navigation.legal },
  ];
  return <main id="inhoud" className="container page-directory" lang={locale}>
    <h1>{t.title}</h1><p>{t.description}</p>
    <div className="page-directory-grid">{groups.map(group => <section key={group.title}>
      <h2>{group.title}</h2>{group.description && <p>{group.description}</p>}
      <ul>{group.links.map(link => <li key={link.href}><Link href={link.href}>{link.label}</Link></li>)}</ul>
    </section>)}</div>
  </main>;
}
