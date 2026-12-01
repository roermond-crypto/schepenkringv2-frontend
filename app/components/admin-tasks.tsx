"use client";

import { TaskPages } from "./task-pages";
import type { Locale } from "../i18n";

/** Administration entry points for operational tasks share the planning task workspace (one design). */
export function AdminTasks({ locale }: { locale: Locale }) {
  return <TaskPages parts={[]} locale={locale} />;
}

export function ApiAdminTasks({ locale }: { locale: Locale }) {
  return <TaskPages parts={[]} locale={locale} />;
}
