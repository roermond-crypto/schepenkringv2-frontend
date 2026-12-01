"use client";

/**
 * Recognisable yacht context for dashboard lists: name + cover photo per yacht id.
 * Results are cached per page session and fetched one at a time so long lists
 * don't hit the API rate limit.
 */
import { useEffect, useState } from "react";
import { api } from "../api-client";
import { YachtThumb } from "./ui";

export type YachtSummary = { id: string; name: string; make: string; model: string; reference?: string; cover?: string | null; build_year?: number | null; loa_cm?: number | null; status?: string };
type YachtRow = { id: string; name: string | null; make: string; model: string; reference?: string; build_year?: number | null; loa_cm?: number | null; status?: string };
type MediaRow = { usage: string; visibility?: string; asset_status?: string; variants?: { url: string; profile: string; format: string }[] };

const summaries = new Map<string, Promise<YachtSummary | null>>();
const covers = new Map<string, Promise<string | null>>();
let queue: Promise<unknown> = Promise.resolve();

/** Serialise background lookups (one request in flight at a time). */
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

export const yachtTitle = (yacht: Pick<YachtRow, "name" | "make" | "model">) => yacht.name || [yacht.make, yacht.model].filter(Boolean).join(" ");

/** Best display image for a yacht's photo list: the hero, else the first ready photo. */
export function pickCover(media: MediaRow[] | undefined): string | null {
  if (!media?.length) return null;
  const ready = media.filter(item => !item.asset_status || item.asset_status === "ready");
  const photo = ready.find(item => item.usage === "hero") ?? ready[0];
  const variants = photo?.variants ?? [];
  return (variants.find(v => v.profile === "display" && v.format === "webp") ?? variants.find(v => v.profile === "display") ?? variants[0])?.url ?? null;
}

/** Resolve only when the browser can actually display the image (broken URLs fall back to the placeholder). */
function decodable(url: string | null): Promise<string | null> {
  if (!url || typeof window === "undefined") return Promise.resolve(url);
  return new Promise(resolve => { const image = new Image(); image.onload = () => resolve(url); image.onerror = () => resolve(null); image.src = url; });
}

export function loadCover(id: string): Promise<string | null> {
  if (!covers.has(id)) covers.set(id, enqueue(() => api<MediaRow[]>("/yachts/" + encodeURIComponent(id) + "/media")).then(result => decodable(pickCover(result.data))).catch(() => { covers.delete(id); return null; }));
  return covers.get(id)!;
}

export function loadYachtSummary(id: string): Promise<YachtSummary | null> {
  if (!summaries.has(id)) summaries.set(id, enqueue(() => api<YachtRow>("/yachts/" + encodeURIComponent(id))).then(async result => {
    const yacht = result.data;
    return { id, name: yachtTitle(yacht), make: yacht.make, model: yacht.model, reference: yacht.reference, build_year: yacht.build_year, loa_cm: yacht.loa_cm, status: yacht.status, cover: await loadCover(id) };
  }).catch(() => null));
  return summaries.get(id)!;
}

export function useYachtCover(id: string | null | undefined) {
  const [cover, setCover] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!id) return;
    let live = true;
    void loadCover(id).then(url => { if (live) setCover(url); });
    return () => { live = false; };
  }, [id]);
  return id ? cover : null;
}

export function useYachtSummary(id: string | null | undefined) {
  const [summary, setSummary] = useState<YachtSummary | null | undefined>(undefined);
  useEffect(() => {
    if (!id) return;
    let live = true;
    void loadYachtSummary(id).then(value => { if (live) setSummary(value); });
    return () => { live = false; };
  }, [id]);
  return id ? summary : null;
}

/** Thumbnail that loads the yacht's cover photo on its own. */
export function YachtCoverThumb({ id, alt = "", size = 44, ratio = 4 / 3, rounded = 10 }: { id: string | null | undefined; alt?: string; size?: number; ratio?: number; rounded?: number }) {
  const cover = useYachtCover(id);
  return <YachtThumb src={cover} alt={alt} size={size} ratio={ratio} rounded={rounded} />;
}
