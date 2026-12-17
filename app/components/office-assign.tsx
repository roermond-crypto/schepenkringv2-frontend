"use client";

import { useEffect, useState } from "react";
import { Select } from "./ui-select";
import { useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { tr, type Locale } from "./ai-office";

type Person = { id: string | number; name: string; email?: string; status?: string };

/** Amsterdam-independent local input value (YYYY-MM-DDTHH:mm) for a datetime-local control. */
const localInput = (date: Date) => {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/**
 * Assign to a colleague and snooze until a chosen moment. The API (office/actions and office/actions/bulk) accepts any active
 * user who can see every selected item, and a future snooze time less than 30 days ahead; it re-validates both.
 */
export function OfficeAssignSnooze({ locale, busy, onAssign, onSnooze }: {
  locale: Locale; busy: boolean;
  onAssign: (assigneeId: number) => void;
  onSnooze: (untilIso: string) => void;
}) {
  const t = tr(locale);
  const { account, platformAdmin } = useSession();
  const canSearchPeople = platformAdmin || account.capabilities.includes("users.view");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [assignee, setAssignee] = useState("");
  const [manualId, setManualId] = useState("");
  const [until, setUntil] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  const params = new URLSearchParams({ per_page: "25" });
  if (query) params.set("search", query);
  const people = useApi<Person[]>(canSearchPeople ? "/users?" + params : null);
  const choices = (people.result?.data ?? []).filter(person => !person.status || person.status === "active");
  const now = new Date();
  const min = localInput(new Date(now.getTime() + 5 * 60000));
  const max = localInput(new Date(now.getTime() + 30 * 86400000 - 60000));
  const target = canSearchPeople ? assignee : manualId;
  const untilDate = until ? new Date(until) : undefined;
  const untilValid = untilDate !== undefined && !Number.isNaN(untilDate.getTime()) && untilDate.getTime() > Date.now() && untilDate.getTime() < Date.now() + 30 * 86400000;
  return <div className="office-assign-snooze ag-row" style={{ flexWrap: "wrap", gap: 8, alignItems: "flex-end" }}>
    <form className="ag-row" style={{ gap: 6, alignItems: "flex-end" }} onSubmit={event => { event.preventDefault(); if (/^\d+$/.test(target)) onAssign(Number(target)); }}>
      {canSearchPeople ? <>
        <label>{t("Find colleague", "Collega zoeken", "Kollegen suchen", "Rechercher un collègue")}
          <input type="search" value={search} maxLength={100} onChange={event => setSearch(event.target.value)} placeholder={t("Name or e-mail…", "Naam of e-mail…", "Name oder E-Mail…", "Nom ou e-mail…")} /></label>
        <label>{t("Assign to", "Toewijzen aan", "Zuweisen an", "Attribuer à")}
          <Select value={assignee} onChange={event => setAssignee(event.target.value)} required>
            <option value="">{people.error ? t("Colleagues could not be loaded", "Collega’s konden niet worden geladen", "Kollegen konnten nicht geladen werden", "Impossible de charger les collègues") : t("Choose a colleague", "Kies een collega", "Kollegen wählen", "Choisir un collègue")}</option>
            {choices.map(person => <option key={person.id} value={String(person.id)}>{person.name}{person.email ? " · " + person.email : ""}{String(person.id) === String(account.id) ? " (" + t("me", "ik", "ich", "moi") + ")" : ""}</option>)}
          </Select></label>
      </> : <label>{t("Colleague user number", "Gebruikersnummer collega", "Benutzernummer des Kollegen", "Numéro d’utilisateur du collègue")}
        <input inputMode="numeric" pattern="\d+" value={manualId} onChange={event => setManualId(event.target.value)} required /></label>}
      <button type="submit" className="ag-btn" disabled={busy || !/^\d+$/.test(target)}>{t("Assign", "Toewijzen", "Zuweisen", "Attribuer")}</button>
    </form>
    <form className="ag-row" style={{ gap: 6, alignItems: "flex-end" }} onSubmit={event => { event.preventDefault(); if (untilValid) onSnooze(untilDate!.toISOString()); }}>
      <label>{t("Snooze until", "Uitstellen tot", "Zurückstellen bis", "Reporter jusqu’au")}
        <input type="datetime-local" value={until} min={min} max={max} onChange={event => setUntil(event.target.value)} required /></label>
      <button type="submit" className="ag-btn" disabled={busy || !untilValid}>{t("Snooze", "Uitstellen", "Zurückstellen", "Reporter")}</button>
    </form>
    <small className="ag-muted" style={{ flexBasis: "100%" }}>{t("The colleague must be able to see every selected item; snoozing is possible up to 30 days ahead.", "De collega moet elke geselecteerde taak kunnen zien; uitstellen kan tot 30 dagen vooruit.", "Der Kollege muss jede ausgewählte Aufgabe sehen können; Zurückstellen ist bis zu 30 Tage im Voraus möglich.", "Le collègue doit pouvoir voir chaque tâche sélectionnée ; le report est possible jusqu’à 30 jours.")}</small>
  </div>;
}
