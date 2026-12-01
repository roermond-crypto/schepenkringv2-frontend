"use client";

import { Select } from "./ui-select";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, LockKeyhole, UploadCloud } from "lucide-react";
import { api, errorMessage } from "../api-client";
import { consentedAttribution } from "../analytics-tracking";
import { AddressMarinaPicker } from "./address-marina-picker";
import { intakeApi, readResume, resumeFragment, resumeKey, type IntakeStatus, type Resume, type Upload } from "../seller-intake";
import "../seller-intake.css";
import { intakeText } from "../seller-intake-copy";
import type { Locale } from "../i18n";
import { normalizePhone, phoneProblem } from "../phone";

export function SellerIntake({initialLocale = "nl", modern = false}: {initialLocale?:Locale; modern?: boolean} = {}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const t = (value: string) => intakeText(locale, value);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [harbour, setHarbour] = useState("");
  const [locationId, setLocationId] = useState("");
  const [locations, setLocations] = useState<{ id: string; name: string }[]>([]);
  function confirmMooring(value: string) {
    setHarbour(value);
    sessionStorage.setItem("nauticsecure.intake-draft", JSON.stringify({ ...draft, harbour: value, locale }));
  }
  const [resume, setResume] = useState<Resume | null>(null);
  const [status, setStatus] = useState<IntakeStatus>();
  const [assets, setAssets] = useState<Upload[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState<File[]>([]);
  const lock = useRef(false);
  const keys = useRef(new Map<string, string>());
  const key = (operation: string) => { if (!keys.current.has(operation)) keys.current.set(operation, crypto.randomUUID()); return keys.current.get(operation)!; };

  async function refresh(access: Resume) {
    const [{ data: current }, { data: files }] = await Promise.all([intakeApi<IntakeStatus>(access, "/status"), intakeApi<Upload[]>(access, "/assets")]);
    setStatus(current); setAssets(files);
    return current;
  }
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const access = readResume();
        const saved = sessionStorage.getItem("nauticsecure.intake-draft");
        if (saved && active) { const value = JSON.parse(saved); setDraft(value); setHarbour(value.harbour ?? ""); if (!modern && ["nl", "en", "de"].includes(value.locale)) setLocale(value.locale); }
        if (access && active) { sessionStorage.setItem(resumeKey, JSON.stringify(access)); setResume(access); await refresh(access); }
      } catch (failure) { if (active) setError(errorMessage(failure)); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api<{ id: string; name: string }[]>("/locations?type=marina", { signal: controller.signal }).then(({ data }) => { if (!controller.signal.aborted) setLocations(data); }).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!resume || !status || busy || status.status !== "uploading" || !assets.some(asset => !["ready", "failed", "rejected", "removed"].includes(asset.status))) return;
    const timer = window.setTimeout(() => { void refresh(resume).catch(failure => setError(errorMessage(failure))); }, 5000);
    return () => window.clearTimeout(timer);
  }, [resume, status, assets, busy]);

  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setMessage("");
    try { await work(); } catch (failure) { setError(errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const contact = { name: form.get("contact_name"), email: form.get("email"), ...(form.get("phone") ? { phone: normalizePhone(String(form.get("phone"))) } : {}) };
      const body = { name: form.get("name"), make: form.get("make"), model: form.get("model"), harbour, description: String(form.get("description") ?? "").replace(/\r?\n/g, " "), locale, contact, attribution: consentedAttribution() };
      const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(body))))).map(byte => byte.toString(16).padStart(2, "0")).join("");
      const createKey = "nauticsecure.intake-create";
      const stored = sessionStorage.getItem(createKey);
      const previous = stored ? JSON.parse(stored) : null;
      const attempt = previous?.fingerprint === fingerprint ? previous : { fingerprint, key: crypto.randomUUID() };
      sessionStorage.setItem(createKey, JSON.stringify(attempt));
      const { data } = await api<IntakeStatus & { resume_token: string }>("/seller-intakes", { method: "POST", body, idempotencyKey: attempt.key });
      const access = { id: data.id, token: data.resume_token };
      sessionStorage.setItem(resumeKey, JSON.stringify(access));
      window.history.replaceState(null, "", "#" + resumeFragment(access));
      setResume(access); setStatus(data);
      sessionStorage.removeItem(createKey);
      sessionStorage.removeItem("nauticsecure.intake-draft");
    });
  }

  function upload(files: File[]) {
    if (!resume) return;
    void run(async () => {
      if (files.some(file => !["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type))) { setError(t("Kies JPG-, PNG-, WebP-foto's of PDF-documenten.")); return; }
      const photos = assets.filter(asset => asset.kind === "image").length + files.filter(file => file.type.startsWith("image/")).length;
      if (photos > 50) { setError(t("Je kunt maximaal 50 foto's toevoegen.")); return; }
      setFailed([]);
      let current = await refresh(resume);
      for (let index = 0; index < files.length; index++) {
        const file = files[index];
        setMessage(locale === "nl" ? `Bestand ${index + 1} van ${files.length} opslaan: ${file.name}` : locale === "de" ? `Datei ${index + 1} von ${files.length} speichern: ${file.name}` : `Saving file ${index + 1} of ${files.length}: ${file.name}`);
        const body = new FormData(); body.set("file", file);
        try {
          const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()))).map(byte => byte.toString(16).padStart(2, "0")).join("");
          const { data } = await intakeApi<Upload>(resume, "/assets", { method: "POST", body, version: current.version, idempotencyKey: key(`upload:${fingerprint}:${current.version}`) });
          current = { ...current, version: data.session_version };
          setStatus(current); setAssets(existing => [...existing.filter(asset => asset.id !== data.id), data]);
        } catch (failure) { setFailed(files.slice(index)); throw failure; }
      }
      await refresh(resume); setMessage(t("Bestanden veilig opgeslagen. We controleren ze voordat je kunt verzenden."));
    });
  }

  const submitted = !!status && status.status !== "uploading";
  const ready = assets.some(asset => asset.kind === "image" && asset.status === "ready") && assets.every(asset => asset.status === "ready");
  function newIntake() {
    sessionStorage.removeItem(resumeKey); window.history.replaceState(null, "", window.location.pathname);
    setResume(null); setStatus(undefined); setAssets([]); setFailed([]); setError(""); setMessage(""); keys.current.clear();
    setDraft({}); setHarbour(""); setLocationId(""); sessionStorage.removeItem("nauticsecure.intake-draft");
  }
  return <main id="inhoud" className={`seller-page${modern ? " seller-modern" : ""}`}>
    {!modern && <label>{locale === "nl" ? "Taal" : locale === "de" ? "Sprache" : "Language"}<Select value={locale} onChange={event => { const next = event.target.value as typeof locale; setLocale(next); if (!resume) sessionStorage.setItem("nauticsecure.intake-draft", JSON.stringify({ ...draft, harbour, locale: next })); }}><option value="nl">Nederlands</option><option value="en">English</option><option value="de">Deutsch</option></Select></label>}
    <div className="seller-intro"><p className="seller-eyebrow">{t("JE BOOT VERKOPEN")}</p><h1>{submitted ? t("Bedankt voor je aanmelding") : t("Jouw boot. Het begint met foto's.")}</h1><p>{submitted ? t("We bereiden je bootpresentatie voor. Je ontvangt een link zodra je concept klaarstaat.") : t("Deel je foto's en vertel ons kort over je boot. Wij helpen je op weg naar een complete presentatie.")}</p></div>
    <div className="seller-layout"><section className="seller-card" aria-busy={busy || loading}>
      {loading ? <p role="status">{t("Je aanmelding openen…")}</p> : submitted ? <div className="seller-thanks"><CheckCircle2 size={52} /><h2>{t("Je gegevens en bestanden zijn opgeslagen")}</h2><p>{t("Je kunt deze pagina sluiten. De verwerking gaat op de achtergrond verder. Er wordt pas gepubliceerd na jouw goedkeuring en de vereiste controles.")}</p><button className="seller-secondary" onClick={newIntake}>{t("Nog een boot aanmelden")}</button></div> : !resume ? <form onSubmit={create} onChange={event => { if (!event.target.getAttribute("name")) return; const form = event.currentTarget; const values = Object.fromEntries(Array.from(new FormData(form).entries()).filter((entry): entry is [string, string] => typeof entry[1] === "string")); setDraft(values); sessionStorage.setItem("nauticsecure.intake-draft", JSON.stringify({ ...values, harbour, locale })); }}>
        <h2>{t("Vertel ons over je boot")}</h2><div className="seller-fields">
          <label className={modern ? "seller-wide" : undefined}>{t("Bootnaam")}<input defaultValue={draft.name ?? ""} name="name" required maxLength={200} autoComplete="off" /></label>
          <label>{t("Merk")}<input defaultValue={draft.make ?? ""} name="make" required maxLength={120} /></label><label>{t("Model")}<input defaultValue={draft.model ?? ""} name="model" required maxLength={120} /></label>
          <div className="seller-wide"><AddressMarinaPicker kind="marina" title={locale === "nl" ? "Ligplaats / haven" : locale === "de" ? "Liegeplatz / Hafen" : "Mooring / marina"} locale={locale} locations={locations} value={locationId} onConfirm={id => { setLocationId(id); confirmMooring(locations.find(item => item.id === id)?.name ?? ""); }} onDescription={confirmMooring} />
          <label>{locale === "nl" ? "Bevestigde ligplaats" : locale === "de" ? "Bestätigter Liegeplatz" : "Confirmed mooring"}<input name="harbour" value={harbour} readOnly maxLength={300} /></label></div>
          <label className="seller-wide">{t("Korte omschrijving")}<textarea defaultValue={draft.description ?? ""} name="description" maxLength={4000} rows={4} placeholder={t("Wat wil je ons over je boot vertellen?")} /></label>
          {modern && <h3 className="seller-wide seller-contact-heading">{locale === "de" ? "Ihre Kontaktdaten" : locale === "nl" ? "Je contactgegevens" : "Your contact details"}</h3>}
          <label>{t("Je naam")}<input defaultValue={draft.contact_name ?? ""} name="contact_name" required maxLength={200} autoComplete="name" /></label><label>{t("E-mailadres")}<input defaultValue={draft.email ?? ""} name="email" type="email" required maxLength={254} autoComplete="email" /></label>
          <label>{t("Telefoonnummer (optioneel)")}<input defaultValue={draft.phone ?? ""} name="phone" type="tel" placeholder="+31 6 12345678" onInput={event => event.currentTarget.setCustomValidity(phoneProblem(event.currentTarget.value, locale, { minDigits: 6 }))} autoComplete="tel" /></label>
        </div><button disabled={busy}>{t("Gegevens opslaan en foto's toevoegen")}</button>
      </form> : status && <>
        <h2>{t("Voeg je foto's en documenten toe")}</h2><p>{t("Je gegevens zijn opgeslagen. Elk bestand wordt direct privé bewaard. Voeg 1–50 foto's toe, plus eventuele PDF-documenten.")}</p>
        <label className="seller-drop"><UploadCloud size={36} /><strong>{t("Foto's of PDF's toevoegen")}</strong><span>{t("JPG, PNG, WebP of PDF")}</span><input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy} onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) upload(files); }} /></label>
        <ul className="seller-files">{assets.map((asset, index) => <li key={asset.id}><span>{asset.kind === "image" ? t("Foto") : "Document"} {index + 1} · {asset.status === "ready" ? t("Opgeslagen en gecontroleerd") : ["failed", "rejected"].includes(asset.status) ? t("Niet bruikbaar — verwijder en voeg opnieuw toe") : t("Opgeslagen, controle bezig")}</span><button type="button" className="seller-secondary" disabled={busy} onClick={() => void run(async () => {
          const current = await refresh(resume);
          await intakeApi(resume, "/assets/" + asset.id, { method: "DELETE", version: current.version, idempotencyKey: key(`delete:${asset.id}:${current.version}`) });
          await refresh(resume);
        })}>{t("Verwijderen")}</button></li>)}</ul>
        {failed.length > 0 && <button className="seller-secondary" disabled={busy} onClick={() => upload(failed)}>{t("Mislukte uploads opnieuw proberen")} ({failed.length})</button>}
        <button className="seller-secondary" disabled={busy} onClick={() => void run(async () => { await refresh(resume); })}>{t("Bestandsstatus vernieuwen")}</button>
        <button disabled={busy || !ready || failed.length > 0} onClick={() => void run(async () => {
          const current = await refresh(resume);
          const { data } = await intakeApi<IntakeStatus>(resume, "/submit", { method: "POST", body: {}, version: current.version, idempotencyKey: key(`submit:${current.version}`) });
          setStatus(data);
        })}>{t("Verstuur mijn boot")}</button>
        {!ready && <p>{t("Verzenden kan zodra minimaal één foto en alle toegevoegde bestanden zijn gecontroleerd.")}</p>}
      </>}
      {error && <div className="seller-error" role="alert"><p>{error}</p>{resume && <button className="seller-secondary" disabled={busy} onClick={() => void run(async () => { await refresh(resume); })}>{t("Opnieuw laden")}</button>}</div>}
      {message && <p role="status">{message}</p>}
      {resume && <details className="seller-resume"><summary>{t("Later verdergaan")}</summary><p>{t("Bewaar deze privélink veilig. Iedereen met deze link kan toegang krijgen tot je voorlopige aanmelding. Voor een gekoppeld account moet je ook inloggen.")}</p><button className="seller-secondary" onClick={() => { void navigator.clipboard.writeText(window.location.origin + "/nl/verkopen/start#" + resumeFragment(resume)).then(() => setMessage(t("Privélink gekopieerd."))).catch(() => setError(t("Kopiëren is niet gelukt. Bewaar de link uit je adresbalk."))); }}>{t("Privélink kopiëren")}</button></details>}
    </section><aside className="seller-aside"><img src="/brand/seller-hero.png" alt={t("Jacht op het water")} /><div><LockKeyhole size={24} /><h2>{t("Privé, tot jij akkoord geeft")}</h2><p>{t("Foto's vormen het begin. Je controleert de presentatie voordat deze verdergaat naar publicatie.")}</p><ol><li>{t("Gegevens en foto's delen")}</li><li>{t("Je concept laten voorbereiden")}</li><li>{t("Controleren en goedkeuren")}</li></ol></div></aside></div>
  </main>;
}
