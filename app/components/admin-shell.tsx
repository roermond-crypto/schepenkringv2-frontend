"use client";

import { Anchor, Bell, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Gavel, LayoutDashboard, Menu, MessageSquare, Moon, Settings, ShipWheel, Sun, TrendingUp, UserRound, Users, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { adminBase, adminHome, adminViews, sidebarViews } from "../admin-preview-data";
import { demoActivity } from "../admin-demo-records";

const icons = [LayoutDashboard, ClipboardList, CalendarDays, Users, Gavel, Anchor, TrendingUp, ShipWheel, MessageSquare, Settings];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [notifications, setNotifications] = useState(false);

  return (
    <div className="admin-shell" lang="en" data-theme={dark ? "dark" : "light"} data-collapsed={collapsed}>
      <a className="skip-link" href="#admin-main">Skip to content</a>
      <header className="admin-topbar">
        <div className="admin-topbar-brand">
          <button className="admin-icon-button admin-mobile-toggle" type="button" aria-label={mobileOpen ? "Close navigation" : "Open navigation"} aria-controls="admin-navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X size={19} /> : <Menu size={19} />}</button>
          <Link href={adminHome} aria-label="NauticSecure admin overview">
            <Image src="/brand/nauticsecure-logo.png" alt="NauticSecure" width={124} height={42} unoptimized />
          </Link>
        </div>
        <div className="admin-topbar-tools">
          <span className="admin-preview-badge">Sample data</span>
          <div className="admin-theme" role="group" aria-label="Color theme">
            <button type="button" aria-label="Light theme" aria-pressed={!dark} onClick={() => setDark(false)}><Sun size={17} /></button>
            <button type="button" aria-label="Dark theme" aria-pressed={dark} onClick={() => setDark(true)}><Moon size={17} /></button>
          </div>
          <div className="admin-notification" onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setNotifications(false);
          }}>
            <button type="button" className="admin-icon-button" aria-label="Notifications" aria-expanded={notifications} aria-controls="admin-notifications" onClick={() => setNotifications(!notifications)} onKeyDown={(event) => {
              if (event.key === "Escape") setNotifications(false);
            }}><Bell size={18} /></button>
            <div className="admin-notification-panel" id="admin-notifications" hidden={!notifications}><strong>Sample notifications</strong>
              <ul className="admin-demo-list">{demoActivity.map(event => <li key={event.id}><strong>{event.title}</strong><span>{event.description}</span></li>)}</ul>
            </div>
          </div>
          <Link className="admin-icon-button admin-account-link" href={`${adminBase}/account`} aria-label="Account settings"><UserRound size={19} /></Link>
        </div>
      </header>
      <div className="admin-layout">
        <aside className="admin-sidebar" data-open={mobileOpen} id="admin-navigation">
          <div className="admin-sidebar-heading">
            <strong>Admin Terminal</strong>
            <button type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}</button>
          </div>
          <nav aria-label="Admin terminal">
            {sidebarViews.map((key, index) => {
              const Icon = icons[index];
              const href = `${adminBase}/${key}`;
              const label = adminViews[key].label;
              return (
                <Link key={key} href={href} title={label} aria-label={label} aria-current={pathname === href ? "page" : undefined} onClick={() => setMobileOpen(false)}>
                  <Icon size={17} aria-hidden="true" /><span>{label}</span>
                </Link>
              );
            })}
          </nav>
          <Link className="admin-back-link" href="/en/auth" onClick={() => setMobileOpen(false)}>Sign-in preview</Link>
        </aside>
        <main id="admin-main" className="admin-main">{children}</main>
      </div>
    </div>
  );
}
