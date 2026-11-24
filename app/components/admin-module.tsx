import { Inbox } from "lucide-react";
import type { ReactNode } from "react";

export function AdminModule({ title, description, label, kind, children }: {
  title: string;
  description: string;
  label?: ReactNode;
  kind?: "marketing";
  children: ReactNode;
}) {
  return <div className={kind ? "admin-page admin-module admin-module-marketing" : "admin-page admin-module"}>
    <header className="admin-module-heading">
      <div>{label && <p>{label}</p>}<h1>{title}</h1><span>{description}</span></div>
    </header>
    {children}
  </div>;
}

export function AdminEmpty({ children }: { children: ReactNode }) {
  return <div className="admin-empty"><Inbox size={24} aria-hidden="true" /><p>{children}</p></div>;
}

export function AdminStatus({ value }: { value: string }) {
  return <span className="admin-status" data-status={value}>{value.replaceAll("_", " ")}</span>;
}
