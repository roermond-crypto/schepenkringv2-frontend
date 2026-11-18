"use client";

import { useState, type ReactNode } from "react";
import { Anchor, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useSession } from "./session-workspace";
import { ScreenshotProfileForm, useLocalAccountProfile } from "./screenshot-actions";
import { IdentityEntry, type IdentityMode } from "./identity-entry";
import "../reference-dashboard.css";

const headings: Record<string, { en: string; nl: string; kicker: string; description?: string }> = {
  "admin/schedule": { en: "Sailing Schedule", nl: "Vaarplanning", kicker: "OPERATIONS & EXPERIENCE MANAGEMENT", description: "Track every test sail and viewing with quick switches between month, week, and day planning." },
  "admin/users": { en: "Personnel Command", nl: "Personeelsbeheer", kicker: "FLEET-WIDE IDENTITY MANAGEMENT" },
  "admin/biddings": { en: "Bid Management", nl: "Biedingen beheren", kicker: "ALL OFFERS ON VESSELS" },
  "admin/harbors": { en: "Harbors", nl: "Jachthavens", kicker: "MARINA OPERATIONS", description: "Resources, berths, appointments and harbor planning." },
  "admin/keywords": { en: "Keywords", nl: "Zoekwoorden", kicker: "KEYWORD INTELLIGENCE ENGINE", description: "Understand on-site searches and organic search queries." },
  "admin/yachts": { en: "Registry Command", nl: "Vlootbeheer", kicker: "FLEET MANAGEMENT SYSTEM" },
  chat: { en: "Messages", nl: "Berichten", kicker: "COMMUNICATION CENTER" },
  account: { en: "Profile Identity", nl: "Profielgegevens", kicker: "PERSONNEL CREDENTIALS & ASSET MANAGEMENT" },
};

export function ReferenceDashboard({ page, children, locale }: { page: string; children: ReactNode; locale: "en" | "nl" }) {
  const heading = headings[page];
  if (!heading) return children;
  return <div className={`reference-dashboard reference-${page.replace("admin/", "")}`}>
    <header className="reference-heading"><div><p className="reference-kicker">{heading.kicker}</p><h1>{heading[locale]}</h1>{heading.description && <p className="reference-description">{heading.description}</p>}</div>{page === "admin/harbors" && <Anchor size={36} aria-hidden="true" />}</header>
    <div className="reference-content">{children}</div>
  </div>;
}

export function AccountIdentity({ children, locale }: { children: ReactNode; locale: "en" | "nl" }) {
  const { account } = useSession();
  const {profile,save,error}=useLocalAccountProfile(account);
  const [tab, setTab] = useState("profile");
  const [uploadMessage,setUploadMessage]=useState("");
  const nl = locale === "nl";
  const titles:Record<string,string>={profile:nl?"Profiel":"Profile",personal:nl?"Persoonlijk":"Personal",address:nl?"Adres":"Address",security:nl?"Beveiliging":"Security",notifications:nl?"Meldingen":"Notifications",password:nl?"Wachtwoord":"Password"};
  return <><div className="reference-account-metrics">
    <div><small>{nl ? "Accountstatus" : "Account status"}</small><strong>{account.status}</strong></div>
    <div><small>{nl ? "E-mailverificatie" : "Email verification"}</small><strong>{account.email_verified ? (nl ? "Geverifieerd" : "Verified") : (nl ? "In afwachting" : "Pending")}</strong></div>
    <div><small>{nl ? "Actieve rollen" : "Assigned roles"}</small><strong>{account.roles.length}</strong></div>
  </div><div className="reference-profile-layout"><aside className="reference-identity-card">
    <div className="reference-avatar">{profile.image?<img src={profile.image} alt={profile.name}/>:<UserRound size={64} strokeWidth={1}/>}</div>
    <label className="screenshot-profile-upload">Change photo<input aria-label="Upload profile photo" type="file" accept="image/png,image/jpeg,image/webp" onChange={event=>{
      const file=event.target.files?.[0];if(!file)return;
      if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>2*1024*1024){setUploadMessage("Choose a PNG, JPEG or WebP image smaller than 2 MB.");return;}
      const reader=new FileReader();reader.onload=()=>{save({...profile,image:String(reader.result)});setUploadMessage("Profile photo saved locally.");};reader.readAsDataURL(file);
    }}/></label>{uploadMessage&&<p role="status">{uploadMessage}</p>}
    <h2>{profile.name}</h2><span className="reference-role">{account.roles.map(r=>r.key.replaceAll("_"," ")).join(" · ")||"Member"}</span>
    <p><Mail size={13}/>{profile.email}</p><div><small>{nl?"Accountstatus":"Account status"}</small><strong>{account.status}</strong></div><div><small>Context</small><strong>{account.active_context.scope_type}</strong></div>
  </aside><div className="reference-account-detail"><nav className="reference-account-tabs" aria-label={nl?"Accountsecties":"Account sections"}>
    {Object.entries(titles).map(([key,label])=><button type="button" key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{key==="profile"?<UserRound size={14}/>:key==="security"?<ShieldCheck size={14}/>:null}{label}</button>)}
  </nav>{error&&<p role="alert">{error}</p>}
  <div className="reference-account-tab" hidden={tab==="security"||tab==="password"}><section className="workspace-panel"><header><h2>{titles[tab]}</h2><p>Personnel Credentials & Asset Management</p></header>
    <ScreenshotProfileForm key={tab} tab={tab} profile={profile} save={save}/>
    <a href={"/"+locale+"/auth"}>{nl?"Uitnodiging accepteren of e-mail verifiëren":"Accept an invitation or verify email"}</a>
  </section></div>
  <div className="reference-account-tab" hidden={tab!=="security"}>{children}</div>
  {tab==="password"&&<section className="workspace-panel"><PasswordRecovery locale={locale}/></section>}
  </div></div></>;
}

function PasswordRecovery({locale}:{locale:"en"|"nl"}) {
  const [mode,setMode]=useState<IdentityMode>("recover");const [notice,setNotice]=useState("");
  return <>{notice&&<p role="status">{notice}</p>}<IdentityEntry locale={locale} mode={mode} setMode={setMode} completed={message=>{setNotice(message);setMode("recover");}}/></>;
}

export function ReferenceMetrics({ items }: { items: { label: string; value: string | number }[] }) {
  return <dl className="reference-metrics">{items.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
