"use client";
import dynamic from "next/dynamic";

// The 404 boundary ships with every page of this segment, so the branded 404 body and its stylesheet
// are split off and only fetched when a 404 is actually shown (still server-rendered).
const LocaleNotFound = dynamic(() => import("../components/locale-not-found").then(module => module.LocaleNotFound));

export default function NotFound() {
  return <LocaleNotFound />;
}
