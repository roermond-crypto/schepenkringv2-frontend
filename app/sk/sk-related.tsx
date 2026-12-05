import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { Locale } from "../i18n";

export function RelatedLinks({ locale, links }: { locale: Locale; links: { href: string; label: string }[] }) {
  return <nav className="sk-related" aria-label={{ nl: "Ook interessant", en: "You may also like", de: "Auch interessant", fr: "À voir aussi" }[locale]}>{links.map(link => <Link key={link.href} href={link.href}>{link.label}<ArrowRight size={17} aria-hidden="true" /></Link>)}</nav>;
}
