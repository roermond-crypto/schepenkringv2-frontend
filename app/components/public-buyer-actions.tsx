"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { consentedAttribution } from "../analytics-tracking";
import { attemptKey } from "../quick-start";
import "../seller-intake.css";
import { normalizePhone, phoneProblem } from "../phone";

export function PublicBuyerActions({ slug, currency }: { slug: string; currency: string | null }) {
  const [intent, setIntent] = useState("question");
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{ case_id: string; message: string; email_confirmation: string }>();
  const lock = useRef(false);
  const storage = `nauticsecure.buyer:${slug}`;
  useEffect(() => { try { const saved = sessionStorage.getItem(storage); if (saved) { const data = JSON.parse(saved); setValues(data.values ?? {}); setIntent(data.intent ?? "question"); } } catch { /* The form remains usable without storage. */ } }, [storage]);
  function save(next: Record<string, string>, type = intent) { setValues(next); try { sessionStorage.setItem(storage, JSON.stringify({ values: next, intent: type })); } catch { /* Preserve in memory. */ } }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const body: Record<string, unknown> = { email: values.email, ...(values.name ? { name: values.name } : {}), ...(values.phone ? { phone: normalizePhone(values.phone) } : {}), attribution: consentedAttribution() };
      if (intent === "offer") {
        if (!currency) throw new Error("De valuta van deze advertentie is niet beschikbaar. Neem contact op met de makelaar.");
        if (!/^\d+(?:\.\d{1,2})?$/.test(values.amount ?? "")) throw new Error("Vul een bedrag met maximaal twee decimalen in.");
        const [whole, fraction = ""] = values.amount.split(".");
        body.amount_minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0")); body.currency = currency;
        if (values.conditions) body.conditions = values.conditions;
        if (values.message) body.message = values.message;
      } else {
        body.type = intent;
        body.message = intent === "viewing" && values.preferred_date ? `Voorkeur bezichtiging: ${values.preferred_date}${values.preferred_time ? " om " + values.preferred_time : ""} (lokale tijd van het jacht).\n\n${values.message ?? ""}` : values.message;
      }
      const path = `/public/listings/${encodeURIComponent(slug)}/${intent === "offer" ? "offers" : "inquiries"}`;
      const { data } = await api<{ case_id: string; message: string; email_confirmation: string }>(path, { method: "POST", body, idempotencyKey: attemptKey(`${storage}:attempt`, JSON.stringify({ path, body })) });
      setReceipt(data); sessionStorage.removeItem(storage);
    } catch (failure) { setError(failure instanceof ApiError && failure.code === "OFFER_BELOW_MINIMUM" ? "Dit bod ligt onder het minimumbedrag dat voor deze boot wordt geaccepteerd en is daarom niet doorgestuurd. Je kunt direct een nieuw bod uitbrengen." : failure instanceof Error && !(failure instanceof ApiError) ? failure.message : errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }
  const field = (name: string, label: string, type = "text", required = false) => <label>{label}<input name={name} type={type} required={required} value={values[name] ?? ""} maxLength={name === "email" ? 254 : 200} ref={name === "phone" ? input => input?.setCustomValidity(phoneProblem(values.phone ?? "", "nl")) : undefined} min={type === "number" ? 1 : undefined} max={type === "number" ? 1000000000 : undefined} step={type === "number" ? "0.01" : undefined} onChange={event => save({ ...values, [name]: event.target.value })} /></label>;
  return <section className="seller-page buyer-actions" aria-label="Reageren op dit jacht"><a className="button button-outline" href={`/api/v1/public/listings/${encodeURIComponent(slug)}/brochure`}>Brochure downloaden (PDF)</a>
    {receipt ? <div className="seller-card" role="status"><h2>Je aanvraag is opgeslagen</h2><p>{receipt.message}</p><p>Dossiernummer: {receipt.case_id}</p><p>{receipt.email_confirmation === "queued" ? "De e-mailbevestiging staat klaar voor verzending." : "Volg de beveiligde link in je e-mail om je dossier te openen."}</p><a href={`/mijn/zaken/${receipt.case_id}`}>Bekijk mijn dossier</a></div> : <div className="seller-card"><div role="group" aria-label="Kies je actie">{[["question", "Vraag stellen"], ["viewing", "Bezichtiging aanvragen"], ["offer", "Bod doen"]].map(([type, label]) => <button type="button" className={intent === type ? "" : "seller-secondary"} aria-pressed={intent === type} key={type} disabled={busy} onClick={() => { setIntent(type); save(values, type); setError(""); }}>{label}</button>)}</div>
      <form onSubmit={submit}><fieldset disabled={busy}><legend>{intent === "offer" ? "Breng een bod uit" : intent === "viewing" ? "Vraag een bezichtiging aan" : "Stel je vraag"}</legend><div className="seller-fields">{field("email", "E-mailadres", "email", true)}{field("name", intent === "offer" ? "Naam (optioneel)" : "Naam", "text", intent !== "offer")}{field("phone", "Telefoon (optioneel, +31…)", "tel")}{intent === "offer" && field("amount", `Bod in ${currency}`, "number", true)}</div>
        {intent === "viewing" && <><div className="seller-fields">{field("preferred_date", "Gewenste datum", "date", true)}{field("preferred_time", "Gewenste tijd (optioneel)", "time")}</div><p>Dit is een aanvraag. De makelaar bevestigt de beschikbaarheid en afspraak afzonderlijk.</p></>}
        <label>{intent === "viewing" ? "Gewenste datum en bericht" : "Bericht"}<textarea maxLength={intent === "viewing" ? 3800 : 4000} minLength={intent === "offer" ? undefined : 2} required={intent !== "offer"} value={values.message ?? ""} onChange={event => save({ ...values, message: event.target.value })} /></label>
        {intent === "offer" && <label>Voorwaarden (optioneel)<textarea maxLength={2000} value={values.conditions ?? ""} onChange={event => save({ ...values, conditions: event.target.value })} /></label>}
        <p>Je ontvangt een beveiligde e-maillink om je aanvraag te volgen. Een bod wordt pas bindend na de vereiste afspraken en goedkeuringen.</p><button disabled={busy}>{busy ? "Opslaan…" : "Versturen"}</button>
      </fieldset></form>{error && <p className="seller-error" role="alert">{error}</p>}
    </div>}
  </section>;
}
