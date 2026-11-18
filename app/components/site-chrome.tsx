import { ArrowRight, ArrowUp, LogIn, MessageCircle } from "lucide-react";
import Link from "next/link";
import { liveSite, navigation, routes } from "../content";
import { LanguagePicker } from "./language-picker";
import { MobileMenu } from "./mobile-menu";
import { BrandLogo } from "./brand-logo";

const signIn = { label: "Inloggen", href: routes.login };

function Brand({ logo }: {logo?: string}) {
  return (
    <Link className="brand" href={routes.home} aria-label="NauticSecure, homepage">
      <BrandLogo url={logo} />
    </Link>
  );
}

export function SiteHeader({ logo }: {logo?: string}) {
  return (
    <>
      <a className="skip-link" href="#inhoud">Naar inhoud</a>
      <header className="site-header" id="boven">
        <div className="container header-inner">
          <Brand logo={logo} />
          <nav className="desktop-nav" aria-label="Hoofdnavigatie">
            <Link href={routes.sell}>Verkopen</Link>
            <Link href={routes.buy}>Aankopen</Link>
          </nav>
          <div className="header-actions">
            <LanguagePicker />
            <Link className="button header-login" href={signIn.href}>
              <LogIn size={14} aria-hidden="true" /> {signIn.label} <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <MobileMenu links={[{ label: "Verkopen", href: routes.sell }, { label: "Aankopen", href: routes.buy }, signIn]} />
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter({ logo }: {logo?: string}) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div><Brand logo={logo} /><p>Begeleiding bij de aan- en verkoop<br />van pleziervaartuigen.</p></div>
          <nav aria-label="Footernavigatie">
            <h2>Snelle links</h2>
            {navigation.map(({ label, href }) => <Link key={href} href={href}>{label}</Link>)}
            <Link href={routes.contact}>Contact</Link>
          </nav>
          <nav aria-label="Juridische informatie">
            <h2>Juridisch</h2>
            <a href={`${liveSite}/nl/legal/cookie-policy`}>Cookieverklaring NauticSecure</a>
            <a href={`${liveSite}/nl/legal/privacy-policy`}>Privacyverklaring NauticSecure</a>
            <a href={`${liveSite}/nl/legal/terms-of-service`}>Servicevoorwaarden NauticSecure</a>
          </nav>
          <div>
            <h2><Link href={routes.contact}>Contact</Link></h2>
            <address>Hertenerweg 2<br />6049 AA Herten</address>
            <a href="mailto:info@nauticsecure.nl">info@nauticsecure.nl</a>
          </div>
        </div>
        <div className="footer-bottom">
          <small>© {new Date().getFullYear()} NauticSecure B.V.</small>
          <div className="footer-actions">
            <LanguagePicker />
            <a href="#boven">Terug naar boven <ArrowUp size={15} aria-hidden="true" /></a>
          </div>
        </div>
      </div>
      <a className="live-assistant" href={liveSite + routes.home} aria-label="Ga naar de live website voor de NauticSecure-assistent" title="NauticSecure-assistent op de live website">
        <MessageCircle size={24} aria-hidden="true" />
      </a>
    </footer>
  );
}
