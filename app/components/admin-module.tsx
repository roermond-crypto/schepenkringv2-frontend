"use client";

import { Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { useLocale } from "./locale-context";
import { statusLabel } from "../i18n-terms";

export function AdminModule({ title, description, label, kind, children }: {
  title: string;
  description: string;
  label?: ReactNode;
  kind?: "marketing";
  children: ReactNode;
}) {
  return <div className={kind ? "admin-page admin-module admin-module-marketing" : "admin-page admin-module"}>
    <header className="admin-module-heading">
      <div>{label && <p>{label}</p>}<h1>{title}</h1>{description && <span>{description}</span>}</div>
    </header>
    {children}
  </div>;
}

export function AdminEmpty({ children }: { children: ReactNode }) {
  return <div className="admin-empty"><Inbox size={24} aria-hidden="true" /><p>{children}</p></div>;
}

export function AdminStatus({ value }: { value: string }) {
  const locale = useLocale();
  return <span className="admin-status" data-status={value}>{statusLabel(locale, value)}</span>;
}