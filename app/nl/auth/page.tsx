import { Fingerprint, Network, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { SignInPreview } from "../../components/sign-in-preview";
import "../../account.css";

export const metadata: Metadata = {
  title: "Inloggen | NauticSecure",
  robots: { index: false, follow: false },
};

const benefits = [
  { icon: ShieldCheck, title: "Veilige betaling", text: "Een onafhankelijke derdenrekening ondersteunt de afhandeling." },
  { icon: Fingerprint, title: "Kopers en verkopers", text: "Duidelijke stappen vanaf de eerste aanvraag." },
  { icon: Network, title: "Begeleide overdracht", text: "Houd zicht op je afspraken en de volgende stap." },
];

export default function LoginPage() {
  return (
    <main id="inhoud" className="account-login">
      <div className="container account-login-grid">
        <section className="account-login-story" aria-labelledby="account-intro">
          <Image src="/brand/home-hero.png" fill sizes="(max-width: 900px) 100vw, 50vw" alt="" preload />
          <div className="account-login-story-copy">
            <p className="account-kicker">Vertrouwde jachttransacties</p>
            <h2 id="account-intro">Koop en verkoop je jacht met vertrouwen.</h2>
            <p>Van eerste aanvraag tot overdracht brengt NauticSecure kopers, verkopers en makelaars samen.</p>
            <ul className="account-benefits">
              {benefits.map(({ icon: Icon, title, text }) => (
                <li key={title}><Icon size={19} aria-hidden="true" /><strong>{title}</strong><p>{text}</p></li>
              ))}
            </ul>
            <address>Hertenerweg 2, 6049 AA Herten</address>
          </div>
        </section>
        <SignInPreview />
      </div>
    </main>
  );
}
