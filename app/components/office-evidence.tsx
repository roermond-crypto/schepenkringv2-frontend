"use client";

import { useEffect, useState } from "react";
import { ApiError } from "../api-client";
import { Feedback, tr, type Locale } from "./ai-office";

type Source = { type: string; id: string; url: string | null };
type Preview = { kind: "image" | "pdf" | "text"; value: string };

export function OfficeEvidence({ sources, locale }: { sources: Source[]; locale: Locale }) {
  const t = tr(locale);
  const [selected, setSelected] = useState<Source>();
  const [preview, setPreview] = useState<Preview>();
  const [fault, setFault] = useState<unknown>();
  useEffect(() => {
    setPreview(undefined); setFault(undefined);
    if (!selected?.url) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    const load = async () => {
      try {
        const url = new URL(selected.url!, window.location.origin);
        if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/v1/")) throw new Error("Invalid evidence source");
        const response = await fetch(url, { credentials: "same-origin", cache: "no-store", redirect: "error", signal: controller.signal });
        if (!response.ok) throw new ApiError(response.status, "EVIDENCE_UNAVAILABLE", t("Evidence could not be loaded.", "Bronmateriaal kon niet worden geladen."));
        const mime = response.headers.get("content-type")?.split(";")[0];
        if (["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"].includes(mime ?? "")) {
          const blob = await response.blob();
          if (controller.signal.aborted) return;
          objectUrl = URL.createObjectURL(blob);
          setPreview({ kind: mime === "application/pdf" ? "pdf" : "image", value: objectUrl });
        } else if (mime === "application/json") {
          const json = await response.json();
          const data = json.data;
          // Messages resolve to the single-message endpoint; an older list-shaped response is still searched by ID.
          const message = selected.type !== "message" ? undefined : Array.isArray(data) ? data.find((entry: { id: string }) => entry.id === selected.id) : data?.id === selected.id ? data : undefined;
          if (selected.type === "message" && !message) throw new ApiError(404, "EVIDENCE_UNAVAILABLE", t("Original message was not returned by the source.", "Het oorspronkelijke bericht is niet teruggegeven door de bron."));
          if (!controller.signal.aborted) setPreview({ kind: "text", value: selected.type === "message" ? message?.text ?? t("No plain text.", "Geen platte tekst.") : JSON.stringify(data, null, 2) });
        } else {
          throw new Error("Unsupported evidence format");
        }
      } catch (error) {
        if (!controller.signal.aborted) setFault(error);
      }
    };
    void load();
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [selected, locale]);
  return <div>
    {sources.filter(source => source.url).map(source => <button key={source.type + source.id} type="button" aria-pressed={selected === source}
      onClick={() => setSelected(selected === source ? undefined : source)}>{t("View original", "Origineel bekijken")}: {source.type} · {source.id}</button>)}
    {selected && !preview && !fault && <p role="status">{t("Loading evidence…", "Bronmateriaal laden…")}</p>}
    {preview?.kind === "image" && <img className="office-evidence-image" src={preview.value} alt={t("Original evidence", "Origineel bronmateriaal")} />}
    {preview?.kind === "pdf" && <iframe className="office-evidence-pdf" src={preview.value} sandbox="" title={t("Original evidence", "Origineel bronmateriaal")} />}
    {preview && preview.kind !== "text" && <p><a href={preview.value} target="_blank" rel="noreferrer">{t("Open original in new tab", "Origineel openen in nieuw tabblad")}</a></p>}
    {preview?.kind === "text" && <pre className="office-plain-text">{preview.value}</pre>}
    <Feedback fault={fault} locale={locale} />
  </div>;
}
