"use client";

import { mutation } from "../api-client";
import { ApiState, useApi } from "./api-state";
import { pretty, useYachtAction, YachtActionState, type Locale } from "./yacht-actions";

type Assignment = {id: string; user_id: number; capacity: string; source: string; status: string};

export function YachtAssignments({path, locale}: {path: string; locale: Locale}) {
  const nl = locale === "nl";
  const state = useApi<Assignment[]>(path);
  const action = useYachtAction();
  const rows = state.result?.data;
  return <section className="workspace-panel">
    <h3>{nl ? "Toewijzingen" : "Assignments"}</h3>
    <ApiState error={state.error} retry={state.reload}>{rows && <>
      {!rows.length && <p>{nl ? "Er zijn geen toewijzingen." : "No assignments yet."}</p>}
      <ul>{rows.map(row => <li key={row.id}>
        <p>{nl ? "Gebruiker" : "User"} {row.user_id} · {pretty(row.capacity)} · {pretty(row.status)}</p>
        {row.status === "active" && row.source !== "ownership" && <details><summary>{nl ? "Toegang intrekken" : "Revoke access"}</summary>
          <form onSubmit={event => {
            event.preventDefault();
            const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
            void action.run(async () => {
              await mutation(path + "/" + encodeURIComponent(row.id) + "/revoke", "POST", {reason});
              state.reload();
            });
          }}><fieldset className="workspace-form" disabled={action.busy}>
            <legend>{nl ? "Toegang intrekken" : "Revoke access"}</legend>
            <label>{nl ? "Reden" : "Reason"}<input required minLength={3} maxLength={500} name="reason" /></label>
            <button>{nl ? "Intrekken" : "Revoke"}</button>
          </fieldset></form>
        </details>}
      </li>)}</ul>
    </>}</ApiState>
    <details><summary>{nl ? "Toegang toewijzen" : "Assign access"}</summary>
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
        <legend>{nl ? "Nieuwe toewijzing" : "New assignment"}</legend>
        <label>{nl ? "Gebruikers-ID" : "User ID"}<input name="user" type="number" min={1} step={1} required /></label>
        <label>{nl ? "Rol" : "Capacity"}<select name="capacity">
          <option value="broker">{nl ? "Makelaar" : "Broker"}</option><option value="seller">{nl ? "Verkoper" : "Seller"}</option>
          <option value="location_staff">{nl ? "Havenmedewerker" : "Harbour staff"}</option>
        </select></label>
        <label>{nl ? "Reden" : "Reason"}<input required minLength={3} maxLength={500} name="reason" /></label>
        <button>{nl ? "Toewijzen" : "Assign"}</button>
      </fieldset></form>
    </details>
    <YachtActionState action={action} locale={locale} reload={state.reload} />
  </section>;
}
