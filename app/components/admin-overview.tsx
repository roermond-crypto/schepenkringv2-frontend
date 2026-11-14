"use client";

import { Activity, ArrowRight, CalendarDays, CheckCircle2, CircleAlert, Clock, Layers, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { demoActivity, demoAppointments } from "../admin-demo-records";
import { adminBase, adminViews, quickViews } from "../admin-preview-data";

const metrics = [
  { label: "Active bids", key: "admin/biddings", icon: TrendingUp, week: 7, month: 24, trend: [24, 42, 34, 58, 47, 70, 84] },
  { label: "Pending manifest", key: "admin/tasks", icon: Clock, week: 5, month: 16, trend: [25, 38, 62, 42, 55, 61, 66] },
  { label: "Fleet in intake", key: "admin/yachts", icon: CircleAlert, week: 4, month: 11, trend: [24, 28, 45, 38, 50, 63, 72] },
  { label: "Completed sales", key: "admin/yachts", icon: CheckCircle2, week: 2, month: 8, trend: [18, 35, 29, 47, 49, 68, 76] },
];

const snapshots = [["Boats in intake", "11"], ["Avg days to sale", "34 days"], ["Conversion", "24%"], ["Revenue this month", "€176,500"]];

export function AdminOverview() {
  const [period, setPeriod] = useState<"week" | "month">("week");
  return (
    <div className="admin-page admin-overview">
      <section className="admin-welcome" aria-labelledby="admin-overview-title">
        <div><p>Welcome back, Mara Demo</p><h1 id="admin-overview-title">Admin Overview</h1><span>Sample data</span></div>
        <div className="admin-segments" role="group" aria-label="Reporting period">
          <button type="button" aria-pressed={period === "week"} onClick={() => setPeriod("week")}>7 days</button>
          <button type="button" aria-pressed={period === "month"} onClick={() => setPeriod("month")}>30 days</button>
        </div>
      </section>
      <div className="admin-metrics" aria-label="Key metrics">
        {metrics.map(({ label, key, icon: Icon, week, month, trend }) => (
          <Link className="admin-metric" href={`${adminBase}/${key}`} key={label}>
            <div className="admin-metric-top"><span><Icon size={20} aria-hidden="true" /></span><small>Preview</small></div>
            <h2>{label}</h2>
            <strong>{period === "week" ? week : month}</strong>
            <p>{period === "week" ? "Weekly trend" : "Monthly trend"}</p>
            <div className="admin-metric-chart" aria-hidden="true">{trend.map((value, index) => <i key={index} style={{ height: `${period === "week" ? value : Math.min(100, value + index * 4)}%` }} />)}</div>
            <span className="admin-metric-link">View details <ArrowRight size={15} aria-hidden="true" /></span>
          </Link>
        ))}
      </div>
      <section className="admin-panel admin-performance" aria-labelledby="performance-title">
        <header><div><p>Business insights</p><h2 id="performance-title">Performance Snapshot</h2></div><Sparkles size={21} aria-hidden="true" /></header>
        <div className="admin-snapshots">
          {snapshots.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
        </div>
      </section>
      <div className="admin-overview-pair">
        <section className="admin-panel"><h2>Yesterday Performance</h2><ul className="admin-demo-list">
          <li><strong>New inquiries</strong><span>5</span></li><li><strong>Viewing requests</strong><span>3</span></li><li><strong>New bids</strong><span>2</span></li>
        </ul></section>
        <section className="admin-panel"><h2>Latest Platform Activity</h2><ul className="admin-demo-list">
          {demoActivity.map(event => <li key={event.id}><strong>{event.title}</strong><span>{event.description}</span></li>)}
        </ul></section>
      </div>
      <section className="admin-panel" aria-labelledby="quick-access-title">
        <h2 id="quick-access-title">Quick access</h2>
        <div className="admin-shortcuts">
          {quickViews.map(key => {
            const { label, description } = adminViews[key];
            return <Link key={key} href={`${adminBase}/${key}`}><Layers size={19} aria-hidden="true" /><div><strong>{label}</strong><p>{description}</p></div><ArrowRight size={16} aria-hidden="true" /></Link>;
          })}
        </div>
      </section>
      <div className="admin-overview-pair">
        <section className="admin-panel"><h2><CalendarDays size={20} aria-hidden="true" />Bookings &amp; Test Drives</h2><Link className="admin-inline-link" href={`${adminBase}/admin/schedule`}>Open full schedule <ArrowRight size={16} aria-hidden="true" /></Link></section>
        <section className="admin-panel"><h2><Activity size={20} aria-hidden="true" />Upcoming events</h2><ul className="admin-demo-list">
          {demoAppointments.map(event => <li key={event.title}><strong>{event.title}</strong><span>{event.place} · {event.time}</span></li>)}
        </ul></section>
      </div>
    </div>
  );
}
