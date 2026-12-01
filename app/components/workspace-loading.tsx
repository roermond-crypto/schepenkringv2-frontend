"use client";

import { BrandLogo } from "./brand-logo";
import { translate } from "../i18n";
import { useLocale } from "./locale-context";
import type { Locale } from "../i18n";

export function LoadingRows({ label }: { label?: string }) {
  const locale = useLocale();
  label ??= translate(locale, {nl: "Gegevens laden…", en: "Loading data…", de: "Daten werden geladen…", fr: "Chargement des données…"});
  return <div className="workspace-loading-rows" role="status">
    <span className="workspace-visually-hidden">{label}</span>
    <span className="workspace-skeleton" aria-hidden="true" />
    <span className="workspace-skeleton" aria-hidden="true" />
    <span className="workspace-skeleton" aria-hidden="true" />
  </div>;
}

export function WorkspaceLoading({ overview, locale, logo }: { overview: boolean; locale: Locale; logo?: string }) {
  const label = translate(locale, {nl: "Dashboard laden…", en: "Loading dashboard…", de: "Dashboard wird geladen…", fr: "Chargement du tableau de bord…"});

  if (!overview) return <main className="workspace" lang={locale}>
    <section className="workspace-panel"><LoadingRows label={label} /></section>
  </main>;

  return <div className="admin-shell" lang={locale}>
    <span className="workspace-visually-hidden" role="status">{label}</span>
    <header className="admin-topbar">
      <div className="admin-topbar-brand">
        <BrandLogo url={logo} width={124} height={42} />
      </div>
      <div className="admin-topbar-tools" aria-hidden="true">
        <span className="workspace-skeleton admin-loading-theme" />
        <span className="workspace-skeleton admin-loading-icon" />
        <span className="workspace-skeleton admin-loading-icon" />
      </div>
    </header>
    <div className="admin-layout">
      <div className="admin-sidebar admin-loading-sidebar" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => <span key={index} className="workspace-skeleton" />)}
      </div>
      <main className="admin-main" aria-busy="true">
        <div className="workspace admin-workspace">
          <div className="admin-page admin-overview" aria-hidden="true">
            <div className="admin-welcome admin-loading-welcome">
              <span className="workspace-skeleton" />
              <span className="workspace-skeleton" />
            </div>
            <div className="admin-metrics">
              {Array.from({ length: 4 }, (_, index) => <div className="admin-metric admin-loading-card" key={index}>
                <span className="workspace-skeleton admin-loading-icon" />
                <span className="workspace-skeleton admin-loading-heading" />
                <span className="workspace-skeleton admin-loading-total" />
                <span className="workspace-skeleton admin-loading-chart" />
              </div>)}
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>;
}