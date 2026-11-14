import { ArrowRight, Fingerprint, LogIn, Network, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SignInPreview } from "../../components/sign-in-preview";
import { liveSite, routes } from "../../content";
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

export default function EnglishSignIn() {
  return (
    <div lang="en">
    <a className="skip-link" href="#inhoud">Skip to content</a>
    <header className="site-header">
      <div className="container header-inner">
        <Link className="brand" href={routes.home} aria-label="NauticSecure home">
          <Image src="/brand/nauticsecure-logo.png" alt="NauticSecure" width={160} height={52} unoptimized />
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href={`${liveSite}/en/verkopen`}>Sell</a><a href={`${liveSite}/en/aankopen`}>Buy</a>
        </nav>
        <div className="header-actions">
          <Link className="english-locale-link" href={routes.login} hrefLang="nl" aria-label="Open Dutch sign-in preview">EN</Link>
          <a className="button header-login" href={`${liveSite}/en/auth`}><LogIn size={14} aria-hidden="true" /> Sign in <ArrowRight size={14} aria-hidden="true" /></a>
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
        <SignInPreview locale="en" />
      </div>
    </main>
    </div>
  );
}
