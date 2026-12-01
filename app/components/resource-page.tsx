"use client";

import Link from "next/link";
import {usePathname, useRouter, useSearchParams} from "next/navigation";
import type {ReactNode} from "react";

/** One route convention for existing administration catalogs, without new APIs. */
export function useResourcePage(resource: string, module = "admin") {
  const pathname = usePathname(), query = useSearchParams(), router = useRouter();
  const segment = pathname.split("/")[1];
  const locale = segment === "en" || segment === "de" || segment === "fr" ? segment : "nl";
  const base = `/${locale}/dashboard/${module}/${resource}`;
  const section = query.get("section");
  const route = pathname.startsWith(base + "/") ? pathname.slice(base.length + 1)
    : section?.startsWith(resource + "/") ? section.slice(resource.length + 1) : "";
  const [record, action] = route.split("/");
  const creating = record === "new", id = record && !creating ? decodeURIComponent(record) : undefined;
  function href(record?: string, edit = false, values?: Record<string,string>) {
    const params = new URLSearchParams(query);
    params.delete("section"); params.delete("saved");
    if(resource.startsWith("finance"))params.delete("invoice");
    if(resource === "forms/reviews")params.delete("submission");
    Object.entries(values ?? {}).forEach(([key,value]) => params.set(key,value));
    return base + (record ? "/" + encodeURIComponent(record) + (edit ? "/edit" : "") : "") + (params.size ? "?" + params : "");
  }
  return {id, creating, editing: action === "edit", locale, href,
    open: (record?: string, edit = false, values?: Record<string,string>) => router.push(href(record, edit, values)),
    saved: (record: string) => router.replace(href(record)),
  };
}

export function ResourcePage({title, back, edit, children}: {title: string; back: string; edit?: string; children: ReactNode}) {
  const segment = usePathname().split("/")[1];
  const text = ({ nl: ["Terug naar overzicht", "Bewerken"], de: ["Zurück zur Übersicht", "Bearbeiten"], fr: ["Retour à la liste", "Modifier"] } as Record<string, [string, string]>)[segment] ?? ["Back to list", "Edit"];
  return <div className="ns-resource-page">
    <div className="ns-form-actions"><Link className="ns-button" href={back}>{text[0]}</Link>
      {edit && <Link className="ns-button ns-primary" href={edit}>{text[1]}</Link>}</div>
    <h2>{title}</h2>{children}
  </div>;
}
