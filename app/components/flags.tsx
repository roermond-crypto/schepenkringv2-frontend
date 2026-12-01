/** Small inline SVG flags for the interface languages (no image requests, crisp at any size). */
type Code = "nl" | "en" | "de" | "fr";

const flags: Record<Code, React.ReactNode> = {
  nl: <><rect width="24" height="6" fill="#AE1C28" /><rect y="6" width="24" height="6" fill="#fff" /><rect y="12" width="24" height="6" fill="#21468B" /></>,
  de: <><rect width="24" height="6" fill="#000" /><rect y="6" width="24" height="6" fill="#DD0000" /><rect y="12" width="24" height="6" fill="#FFCE00" /></>,
  fr: <><rect width="8" height="18" fill="#002654" /><rect x="8" width="8" height="18" fill="#fff" /><rect x="16" width="8" height="18" fill="#CE1126" /></>,
  en: <>
    <rect width="24" height="18" fill="#012169" />
    <path d="M0 0l24 18M24 0L0 18" stroke="#fff" strokeWidth="3.6" />
    <path d="M0 0l24 18M24 0L0 18" stroke="#C8102E" strokeWidth="1.4" />
    <path d="M12 0v18M0 9h24" stroke="#fff" strokeWidth="6" />
    <path d="M12 0v18M0 9h24" stroke="#C8102E" strokeWidth="3.4" />
  </>,
};

/** Maps "nl", "nl-NL", "en-GB", "de_DE", "FR" … to a flag code, or null when it isn't a known language. */
export function flagCode(value: string | null | undefined): Code | null {
  const code = (value ?? "").trim().toLowerCase().slice(0, 2);
  return /^(nl|en|de|fr)$/.test(code) && /^[a-z]{2}([-_][a-z]{2})?$/i.test((value ?? "").trim()) ? code as Code : null;
}

export function Flag({ code, size = 18 }: { code: string; size?: number }) {
  const key = flagCode(code);
  if (!key) return null;
  return <svg className="ui-flag" viewBox="0 0 24 18" width={size} height={Math.round(size * 0.75)} aria-hidden="true" preserveAspectRatio="none">
    <clipPath id={`flag-clip-${key}`}><rect width="24" height="18" rx="2.5" /></clipPath>
    <g clipPath={`url(#flag-clip-${key})`}>{flags[key]}</g>
  </svg>;
}
