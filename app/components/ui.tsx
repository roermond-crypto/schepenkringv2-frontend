/**
 * Shared NauticSecure UI primitives (dashboard + public site).
 * One design system: styles live in app/ui.css (loaded globally). Tokens: --ui-*.
 */
import Link from "next/link";
import type { ReactNode } from "react";

type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "accent" | "brass";

const AVATAR_TONES = ["teal", "navy", "violet", "amber", "rose", "emerald", "sky", "brass"] as const;

/** Deterministic colour per person so the same customer always looks the same. */
export function avatarTone(seed: string) {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export function initials(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function Avatar({ name, src, size = 36 }: { name: string | null | undefined; src?: string | null; size?: number }) {
  const label = name || "?";
  return <span className={`ui-avatar ui-avatar-${avatarTone(label)}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }} aria-hidden="true">
    {src ? <img src={src} alt="" /> : initials(label)}
  </span>;
}

/** Status pill with a coloured dot. Pass an already translated label. */
export function StatusBadge({ tone = "neutral", children, dot = true }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return <span className={`ui-badge ui-badge-${tone}`}>{dot && <span className="ui-badge-dot" aria-hidden="true" />}{children}</span>;
}

/** Map common workflow/status keys to a tone. */
export function statusTone(status: string | null | undefined): Tone {
  const value = (status ?? "").toLowerCase();
  if (/(approved|published|active|confirmed|completed|done|paid|signed|sold|accepted|verified|resolved|for_sale)/.test(value)) return "success";
  if (/(rejected|failed|declined|cancel|expired|blocked|error|withdrawn|lost)/.test(value)) return "danger";
  if (/(pending|review|requested|waiting|offer|correction|submitted|reserved|under_offer|draft_review|needs)/.test(value)) return "warning";
  if (/(new|open|qualified|in_progress|scheduled|viewing)/.test(value)) return "info";
  return "neutral";
}

/** Yacht photo thumbnail with an anchor-mark fallback. */
export function YachtThumb({ src, alt = "", size = 48, ratio = 4 / 3, rounded = 10 }: { src?: string | null; alt?: string; size?: number; ratio?: number; rounded?: number }) {
  const style = { width: Math.round(size * ratio), height: size, borderRadius: rounded };
  return <span className="ui-thumb" style={style}>
    {src ? <img src={src} alt={alt} loading="lazy" /> : <svg viewBox="0 0 24 24" width={Math.round(size * 0.45)} height={Math.round(size * 0.45)} aria-hidden="true"><path d="M12 2v14M5 12a7 7 0 0 0 14 0M8 6h8M3 20c2 1.3 4 1.3 6 0s4-1.3 6 0 4 1.3 6 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>}
  </span>;
}

/** KPI tile: icon chip, value, label, optional hint and link. */
export function KpiTile({ icon, label, value, hint, href, tone = "accent", trend }: { icon?: ReactNode; label: string; value: ReactNode; hint?: ReactNode; href?: string; tone?: Tone | "violet" | "rose" | "emerald" | "amber" | "sky"; trend?: number[] }) {
  const body = <>
    <span className="ui-kpi-top">{icon && <span className={`ui-kpi-icon ui-chip-${tone}`} aria-hidden="true">{icon}</span>}<span className="ui-kpi-label">{label}</span></span>
    <span className="ui-kpi-value">{value}</span>
    {trend && trend.length > 1 && <Sparkline values={trend} />}
    {hint && <span className="ui-kpi-hint">{hint}</span>}
  </>;
  return href ? <Link href={href} className="ui-kpi ui-kpi-link">{body}</Link> : <div className="ui-kpi">{body}</div>;
}

export function Sparkline({ values, width = 120, height = 32 }: { values: number[]; width?: number; height?: number }) {
  const max = Math.max(1, ...values), step = width / Math.max(1, values.length - 1);
  const points = values.map((value, index) => `${(index * step).toFixed(1)},${(height - 2 - (value / max) * (height - 4)).toFixed(1)}`).join(" ");
  return <svg className="ui-sparkline" viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true" preserveAspectRatio="none">
    <polyline points={`0,${height} ${points} ${width},${height}`} className="ui-sparkline-fill" />
    <polyline points={points} className="ui-sparkline-line" />
  </svg>;
}

/** Friendly empty state with an icon bubble and optional action. */
export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="ui-empty" role="status">
    {icon && <span className="ui-empty-icon" aria-hidden="true">{icon}</span>}
    <strong>{title}</strong>
    {children && <p>{children}</p>}
    {action && <div className="ui-empty-action">{action}</div>}
  </div>;
}

/** Shimmering placeholder rows while data loads. */
export function Skeleton({ rows = 3, height = 16 }: { rows?: number; height?: number }) {
  return <div className="ui-skeleton" aria-hidden="true">{Array.from({ length: rows }, (_, index) => <span key={index} style={{ height, width: `${92 - index * 14}%` }} />)}</div>;
}

/** Card with optional header (title, subtitle, action link). */
export function Card({ title, subtitle, action, icon, children, className = "", flush = false }: { title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; icon?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return <section className={`ui-card ${flush ? "ui-card-flush" : ""} ${className}`.trim()}>
    {(title || action) && <header className="ui-card-head">
      {icon && <span className="ui-card-icon" aria-hidden="true">{icon}</span>}
      <div className="ui-card-titles">{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>
      {action && <div className="ui-card-action">{action}</div>}
    </header>}
    <div className="ui-card-body">{children}</div>
  </section>;
}

/** Labelled value pair for detail panels. */
export function Meta({ label, children }: { label: string; children: ReactNode }) {
  return <div className="ui-meta"><dt>{label}</dt><dd>{children ?? "—"}</dd></div>;
}

export function formatMoney(amount: number | string | null | undefined, currency = "EUR", locale = "nl-NL") {
  if (amount === null || amount === undefined || amount === "") return "—";
  const value = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(value)) return String(amount);
  return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
}
