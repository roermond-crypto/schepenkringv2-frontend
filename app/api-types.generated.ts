// Generated foundation DTOs from OpenAPI 0.32.2. Run npm run api:sync.

export type Meta = { "request_id": string };

export type Bootstrap = { "data": { "brand": { "key": "nauticsecure" | "schepenkring"; "name": string; "logo_url": string | null }; "locale": "nl" | "en" | "de" | "fr"; "available_locales": Array<"nl" | "en" | "de" | "fr">; "navigation": Array<{ "key": string; "href": string; "label"?: string; "placement"?: "brand" | "header" | "cta" | "account" | "footer" | "legal" }>; "features": Array<"marketplace" | "seller_quick_start" | "login" | "signup" | "contact_form" | "public_assistant">; "version": string }; "meta": Meta };

export type ScopeIdentity = { "id": string; "name": string } | null;

export type Me = { "data": { "id": string; "display_name": string; "email": string; "status": "active"; "email_verified": boolean; "roles": Array<{ "key": string; "scope_type": "platform" | "organization" | "location" | "case"; "scope_id": string | null }>; "capabilities": Array<string>; "active_organization": ScopeIdentity; "active_location": ScopeIdentity; "navigation": Array<string>; "onboarding": { "status": "not_configured" | "not_started" | "in_progress" | "needs_review" | "completed" | "blocked"; "required_actions": Array<string> }; "permission_version"?: number; "readiness"?: { [key: string]: RoleReadiness }; "active_context"?: { "scope_type": "platform" | "organization" | "location" | "case"; "scope_id": string | null }; "portals"?: Array<{ "key": "buyer" | "seller" | "harbour" | "broker" | "super_admin"; "home": string; "mode": "full" | "onboarding"; "scopes": Array<{ "scope_type": "platform" | "organization" | "location" | "case"; "scope_id": string | null }>; "menu": Array<{ "key": string; "scope_type": "platform" | "organization" | "location" | "case" | null | null }> }> }; "meta": Meta };

export type RoleReadiness = { "state": "not_started" | "in_progress" | "needs_review" | "completed" | "blocked"; "mode": "onboarding_only" | "full" | "suspended" };
