import {
  Activity, BadgeCheck, BarChart3, Bot, CheckCheck, Clapperboard, Cpu, FileSignature, FileText, Gauge, History, Image, KeyRound,
  Languages, LayoutTemplate, ListChecks, Mail, Plug, Rss, Scale, Search, Server, Settings2, Share2, ShieldCheck, Sparkles,
  TriangleAlert, Users, Wallet, Webhook, Workflow, type LucideIcon,
} from "lucide-react";

/** Icon per Administration Center section (path without the leading "admin/"). */
const icons: Record<string, LucideIcon> = {
  users: Users, "roles-permissions": ShieldCheck, forms: FileText, "forms/reviews": BadgeCheck, contracts: FileSignature,
  workflows: Workflow, "workflows/reviews": CheckCheck, "email-templates": Mail, content: LayoutTemplate, translations: Languages,
  "legal-pages": Scale, media: Image, "video-studio": Clapperboard, analytics: BarChart3, keywords: Search, social: Share2,
  finance: Wallet, "ops/integrations": Plug, "ops/integrations/feeds": Rss, office: Sparkles, ai: Cpu, ops: Gauge, system: Server,
  "ops/queues": ListChecks, "ops/webhooks": Webhook, "ops/incidents": TriangleAlert, "ops/quality": Activity, audit: History,
  marketing: LayoutTemplate, access: KeyRound, assistant: Bot,
};

export function adminIcon(path: string): LucideIcon {
  return icons[path.replace(/^\/?admin\//, "")] ?? Settings2;
}

/** Colour family per Administration Center group (English group name). */
export const groupTone: Record<string, "violet" | "accent" | "rose" | "emerald" | "amber"> = {
  "People & Access": "violet", "Processes & Documents": "accent", "Content & Marketing": "rose", "Finance & Integrations": "emerald", "AI & Platform": "amber",
};
