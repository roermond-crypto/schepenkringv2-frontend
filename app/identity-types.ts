import type { ScopeType } from "./api-client";

export type Grant = { key: string; scopes: string[] };
export type IdentityRole = {
  id: string; key: string; name: string; role_group: string | null;
  status: "active" | "inactive"; is_system_template: boolean; version: number; grants?: Grant[];
  requires_invitation?: boolean; allowed_scope_types?: ScopeType[] | null;
  effective_restrictions?: { requires_invitation: boolean; allowed_scope_types: ScopeType[] | null; sources: string[] };
};
export type Permission = { key: string; action: string; risk: string; is_assignable: boolean; allowed_scopes: string[] };
export type DirectoryUser = { id: string; name: string; email: string; status: string };
export type Assignment = { id: string; role_key: string; scope_type: ScopeType; scope_id: string | null; revoked_at: string | null; expires_at: string | null };
export type IdentityChange = {
  status: string; change_request_id?: string; version?: number; diff?: { before: Grant[]; after: Grant[] }; impact?: { users: number };
};
export type Approval = { id: string; requester_id: number; target_user_id: number | null; role_id: string; operation: string; reason: string; expires_at: string };
export type AccessPreview = { allowed: boolean; reason_codes: string[]; capabilities: string[]; permission_version?: number };
export type ResourceAccessPreview = AccessPreview & { decision?: {
  permission: string; resource_type: string; resource_id: string; allowed: boolean; reason_code: string;
  matched_grants: { role_key: string; scope_type: ScopeType; scope_id: string | null; scope_rules: string[] }[];
  requires_fresh_mfa: boolean;
} };
export type MatrixPreview = {
  role_id: string; version: number; diff: { before: Grant[]; after: Grant[] };
  impact: { users: number; assignments_by_scope: Partial<Record<ScopeType, number>> };
  requires_approval: boolean; critical_permissions: string[]; blockers: string[]; exceeds_authority: string[];
};
export type ScopeRecord = { id: string; name: string; organization_id?: string };
