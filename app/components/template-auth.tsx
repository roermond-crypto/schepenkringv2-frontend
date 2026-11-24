import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { SignIn } from "./sign-in";
import type { IdentityMode } from "./identity-entry";
import { pwaBrand } from "../pwa-brand";
import "../account.css";
import "../template-auth.css";

export function TemplateAuth({mode,locale="nl"}: {mode?:IdentityMode;locale?:"nl"|"en"}) {
  const nl=locale==="nl";
  return <main className="ns-auth" id="inhoud"><section className="ns-auth-visual"><Link className="ns-auth-brand" href={`/${locale}`}>{pwaBrand.name.toUpperCase()}<small>YACHT PLATFORM</small></Link><div><p className="ns-auth-kicker">{nl?"ONTWORPEN VOOR DE MODERNE JACHTMAKELAAR":"DESIGNED FOR THE MODERN YACHT BROKER"}</p><h1>{nl?"Alles rondom je jachten. Op één plek.":"Everything around your yachts. In one place."}</h1><p>{nl?"Een verfijnd werkplatform voor advertenties, kopers, biedingen en het hele verkoopproces.":"A refined workspace for listings, buyers, offers and the entire sales process."}</p></div><p className="ns-auth-footer"><ShieldCheck size={19}/>{nl?"Eén veilige omgeving voor jouw team en klanten":"One secure workspace for your team and customers"}</p></section><section className="ns-auth-panel"><div className="ns-auth-inner"><p className="ns-auth-kicker">{nl?"WELKOM BIJ":"WELCOME TO"} {pwaBrand.name.toUpperCase()}</p><SignIn locale={locale} initialMode={mode}/><Link className="ns-auth-back" href={`/${locale}`}>← {nl?"Terug naar de website":"Back to website"}</Link></div></section></main>;
}
