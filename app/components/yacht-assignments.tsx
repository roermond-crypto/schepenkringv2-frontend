"use client";

import { Select } from "./ui-select";
import { mutation } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { pretty, useYachtAction, YachtActionState, type Locale } from "./yacht-actions";
import { translate, type Locale as UiLocale } from "../i18n";

type Assignment = {id: string; user_id: number; capacity: string; source: string; status: string};

export function YachtAssignments({path, locale}: {path: string; locale: Locale}) {
  const nl = locale === "nl";
  const state = useApi<Assignment[]>(path);
  const action = useYachtAction();
  const rows = state.result?.data;
  return <section className="workspace-panel">
    <h3>{translate(locale as UiLocale, {nl: "Toewijzingen", en: "Assignments", de: "Zuweisungen", fr: "Attributions"})}</h3>
    <ApiState error={state.error} retry={state.reload}>{rows && <>
      {!rows.length && <p>{translate(locale as UiLocale, {nl: "Er zijn geen toewijzingen.", en: "No assignments yet.", de: "Es gibt noch keine Zuweisungen.", fr: "Aucune attribution pour l’instant."})}</p>}
      <ul>{rows.map(row => <li key={row.id}>
        <p>{translate(locale as UiLocale, {nl: "Gebruiker", en: "User", de: "Benutzer", fr: "Utilisateur"})} {row.user_id} · {pretty(row.capacity)} · {pretty(row.status)}</p>
        {row.status === "active" && row.source !== "ownership" && <details><summary>{translate(locale as UiLocale, {nl: "Toegang intrekken", en: "Revoke access", de: "Zugriff entziehen", fr: "Retirer l’accès"})}</summary>
          <form onSubmit={event => {
            event.preventDefault();
            const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
            void action.run(async () => {
              await mutation(path + "/" + encodeURIComponent(row.id) + "/revoke", "POST", {reason});
              state.reload();
            });
          }}><fieldset className="workspace-form" disabled={action.busy}>
            <legend>{translate(locale as UiLocale, {nl: "Toegang intrekken", en: "Revoke access", de: "Zugriff entziehen", fr: "Retirer l’accès"})}</legend>
            <label>{translate(locale as UiLocale, {nl: "Reden", en: "Reason", de: "Grund", fr: "Motif"})}<input required minLength={3} maxLength={500} name="reason" /></label>
            <button>{translate(locale as UiLocale, {nl: "Intrekken", en: "Revoke", de: "Entziehen", fr: "Retirer"})}</button>
          </fieldset></form>
        </details>}
      </li>)}</ul>
    </>}</ApiState>
    <details><summary>{translate(locale as UiLocale, {nl: "Toegang toewijzen", en: "Assign access", de: "Zugriff zuweisen", fr: "Attribuer l’accès"})}</summary>
      <form onSubmit={event => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        const reason = String(fields.get("reason") ?? "").trim();
        void action.run(async () => {
          await mutation(path, "POST", {user_id:Number(fields.get("user")), capacity:fields.get("capacity"), reason});
          form.reset(); state.reload();
        });
      }}><fieldset className="workspace-form" disabled={action.busy}>
        <legend>{translate(locale as UiLocale, {nl: "Nieuwe toewijzing", en: "New assignment", de: "Neue Zuweisung", fr: "Nouvelle attribution"})}</legend>
        <label>{translate(locale as UiLocale, {nl: "Gebruikers-ID", en: "User ID", de: "Benutzer-ID", fr: "ID utilisateur"})}<input name="user" type="number" min={1} step={1} required /></label>
        <label>{translate(locale as UiLocale, {nl: "Rol", en: "Capacity", de: "Rolle", fr: "Rôle"})}<Select name="capacity">
          <option value="broker">{translate(locale as UiLocale, {nl: "Makelaar", en: "Broker", de: "Makler", fr: "Courtier"})}</option><option value="seller">{translate(locale as UiLocale, {nl: "Verkoper", en: "Seller", de: "Verkäufer", fr: "Vendeur"})}</option>
          <option value="location_staff">{translate(locale as UiLocale, {nl: "Havenmedewerker", en: "Harbour staff", de: "Hafenmitarbeiter", fr: "Personnel du port"})}</option>
        </Select></label>
        <label>{translate(locale as UiLocale, {nl: "Reden", en: "Reason", de: "Grund", fr: "Motif"})}<input required minLength={3} maxLength={500} name="reason" /></label>
        <button>{translate(locale as UiLocale, {nl: "Toewijzen", en: "Assign", de: "Zuweisen", fr: "Attribuer"})}</button>
      </fieldset></form>
    </details>
    <YachtActionState action={action} locale={locale} reload={state.reload} />
  </section>;
}
