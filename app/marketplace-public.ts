import "server-only";
import { cache } from "react";
import type { PublicListing } from "./marketplace";

type Envelope<T> = {data: T; meta?: {next_cursor?: string | null; prev_cursor?: string | null; total?: number; per_page?: number; last_page?: number}};
type Read<T> = {status: number; payload?: Envelope<T>};

export async function publicYachtData<T>(path: string): Promise<Read<T>> {
  const origin = process.env.NAUTICSECURE_API_ORIGIN ??
    (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : undefined);
  if (!origin) return {status: 503};
  try {
    const response = await fetch(new URL("/api/v1/public/listings" + path, origin), {
      headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(4000), redirect: "manual",
    });
    const payload = response.ok || response.status === 301 ? await response.json() as Envelope<T> : undefined;
    return { status: response.status, payload };
  } catch {
    return { status: 503 };
  }
}

/** One public listing; `locale` asks the API for that content language (it falls back to Dutch when not translated). */
export const publicListing = cache((slug: string, locale?: string) => publicYachtData<PublicListing | {redirect_to: string}>("/" + encodeURIComponent(slug) + (locale ? "?locale=" + encodeURIComponent(locale) : "")));
