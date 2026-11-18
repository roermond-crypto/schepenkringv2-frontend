import { ArrowRight, Fingerprint, LogIn, Network, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SignIn } from "../../components/sign-in";
import { liveSite, routes } from "../../content";
import { primaryLogo } from "../../cms-public";
import { BrandLogo } from "../../components/brand-logo";
import "../../account.css";

export const metadata: Metadata = {
  title: "Sign in | NauticSecure",
  robots: { index: false, follow: false },
};

const benefits = [
  { icon: ShieldCheck, title: "Escrow-protected payments", text: "The payment is held until the agreed conditions have been met." },
  { icon: Fingerprint, title: "Verified buyers and sellers", text: "Clear onboarding helps both parties prepare for the transaction." },
  { icon: Network, title: "Broker-guided handover", text: "Keep track of contracts, approvals, and the next steps." },
];

export default async function EnglishSignIn() {
  const logo = await primaryLogo();
  return (
    <div lang="en">
    <a className="skip-link" href="#inhoud">Skip to content</a>
    <header className="site-header">
      <div className="container header-inner">
        <Link className="brand" href={routes.home} aria-label="NauticSecure home">
          <BrandLogo url={logo} />
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href={`${liveSite}/en/verkopen`}>Sell</a><a href={`${liveSite}/en/aankopen`}>Buy</a>
        </nav>
        <div className="header-actions">
          <Link className="english-locale-link" href={routes.login} hrefLang="nl" aria-label="Open Dutch sign-in">NL</Link>
          <a className="button header-login" href="#login-title"><LogIn size={14} aria-hidden="true" /> Sign in <ArrowRight size={14} aria-hidden="true" /></a>
        </div>
      </div>
    </header>
    <main id="inhoud" className="account-login">
      <div className="container account-login-grid">
        <section className="account-login-story" aria-labelledby="account-intro">
          <Image src="/brand/home-hero.png" fill sizes="(max-width: 900px) 100vw, 50vw" alt="" preload />
          <div className="account-login-story-copy">
            <p className="account-kicker">Trusted yacht transactions</p>
            <h2 id="account-intro">Buy and sell your yacht with confidence.</h2>
            <p>NauticSecure brings buyers, sellers, and brokers together from the first inquiry through handover.</p>
            <ul className="account-benefits">
              {benefits.map(({ icon: Icon, title, text }) => <li key={title}><Icon size={19} aria-hidden="true" /><strong>{title}</strong><p>{text}</p></li>)}
            </ul>
            <address>Hertenerweg 2, 6049 AA Herten</address>
          </div>
        </section>
        <SignIn locale="en" />
      </div>
    </main>
    </div>
  );
}
