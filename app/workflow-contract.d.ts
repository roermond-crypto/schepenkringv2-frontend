// Generated from the backend docs/api/types.ts. Run node scripts/sync-workflow-contract.mjs.
export type WorkflowValidationResponse = { "data": { "valid": boolean; "errors": { [key: string]: Array<string> } | Array<unknown>; "blockers": Array<{ "node": string | null; "code": string }>; "impact": { "token": string; "existing_instances": number; "existing_instances_migrated": boolean; "new_instances_version_id": string } | null }; "meta": Meta };

export type Meta = { "request_id": string };

export type WorkflowDetailResponse = { "data": { "id": string; "key": string; "name": string; "category": "onboarding" | "general"; "target_role_group": string; "scope_type": "platform" | "organization" | "location"; "scope_id": string; "organization_id": string | null; "location_id": string | null; "status": "draft" | "active" | "archived"; "active_version_id": string | null; "version": number; "latest_version": WorkflowVersionDetail }; "meta": Meta };

export type WorkflowVersionDetail = { "id": string; "version_no": number; "status": "draft" | "published" | "retired"; "schema_hash": string; "published_at": string | null; "schema": DynamicWorkflowSchema };

export type DynamicWorkflowSchema = { "locale": "nl" | "en" | "de"; "role_keys": Array<string>; "steps": Array<WorkflowStepSchema>; "edges": Array<{ "from": string; "to": string; "priority": number; "condition": WorkflowCondition; "is_default": boolean }> };

export type WorkflowStepSchema = { "key": string; "label_i18n": { "nl"?: string; "en"?: string; "de"?: string }; "type": "entry" | "form" | "verify" | "review" | "email" | "contract" | "payment" | "manual" | "timer" | "done"; "is_required": boolean; "config"?: { "form_version_id"?: string; "email_template_version_id"?: string; "contract_version_id"?: string; "payment_rule_id"?: string; "display_label"?: string; "notification_key"?: string; "reference_id"?: string; "completion_condition"?: WorkflowCondition; "delay_minutes"?: number; "allow_skip"?: boolean } | Array<unknown>; "permission_key"?: string | null; "timeout_minutes"?: number | null; "actions"?: Array<WorkflowActionSchema> };

export type WorkflowCondition = boolean | { "fact"?: string; "op"?: "eq" | "ne" | "in" | "not_in" | "gt" | "gte" | "lt" | "lte" | "exists"; "value"?: string | boolean | number | Array<string | boolean | number>; "all"?: Array<WorkflowCondition>; "any"?: Array<WorkflowCondition> };

export type WorkflowActionSchema = { "key": string; "type": "notify" | "send_email" | "assign" | "require_form" | "contract" | "payment" | "task" | "readiness"; "config"?: { "form_version_id"?: string; "email_template_version_id"?: string; "contract_version_id"?: string; "payment_rule_id"?: string; "display_label"?: string; "notification_key"?: string; "reference_id"?: string; "completion_condition"?: WorkflowCondition; "delay_minutes"?: number; "allow_skip"?: boolean } | Array<unknown>; "mode": "on_enter" | "on_complete"; "sort_order"?: number };

export type EmailTemplateDetailResponse = { "data": { "id": string; "key": string; "name": string; "scope_type": "platform" | "organization" | "location"; "scope_id": string; "organization_id": string | null; "location_id": string | null; "status": "draft" | "active" | "archived"; "active_version_id": string | null; "version": number; "purpose": string; "latest_version": EmailTemplateRevision }; "meta": Meta };

export type EmailTemplateRevision = { "id": string; "version_no": number; "status": "draft" | "published" | "retired"; "checksum": string; "published_at": string | null; "schema": LocalizedEmailTemplateSchema };

export type LocalizedEmailTemplateSchema = { "default_locale": "nl" | "en" | "de"; "subject_i18n": { "nl"?: string; "en"?: string; "de"?: string }; "body_structured_i18n": { "nl"?: Array<EmailTemplateSection>; "en"?: Array<EmailTemplateSection>; "de"?: Array<EmailTemplateSection> }; "allowed_variables_json": Array<"user.first_name" | "brand.name" | "brand.logo_url" | "workflow.step_url"> };

export type EmailTemplateSection = { "id": string; "type": "text" | "steps" | "cta"; "title": string; "body"?: string; "items"?: Array<{ "title": string; "body": string }>; "cta"?: { "label": string; "href": string } };

export type WorkflowRuntimeInstance = { "id": string; "workflow_id": string; "version_id": string; "subject_type": "user" | "organization"; "subject_id": string; "role_key": string; "scope_type": "platform" | "organization" | "location"; "scope_id": string; "status": "not_started" | "in_progress" | "waiting_input" | "waiting_review" | "blocked" | "completed" | "cancelled"; "version": number; "active_step_key": string | null; "active_step": WorkflowRuntimeStep; "wake_at": string | null; "started_at": string | null; "completed_at": string | null; "blockers": Array<{ "code": string; "action": string }>; "allowed_actions": Array<"continue" | "cancel" | "skip" | "approve" | "reject">; "history": Array<{ "id": string; "step_key": string; "status": "pending" | "running" | "waiting" | "completed" | "skipped" | "failed"; "attempt": number; "error_code": string | null; "started_at": string | null; "finished_at": string | null }> };

export type WorkflowRuntimeStep = { "key": string; "type": "entry" | "form" | "verify" | "review" | "email" | "contract" | "payment" | "manual" | "timer" | "done"; "label_i18n": { [key: string]: string }; "is_required": boolean; "form_version_id": string | null; "form_id": string | null; "email_delivery_ids": Array<string>; "form_actions": Array<{ "action_key": string; "form_version_id": string }> } | null;

export type WorkflowReviewQueueResponse = { "data": Array<WorkflowRuntimeInstance>; "meta": WorkflowPageMeta };

export type WorkflowPageMeta = { "request_id": string; "current_page": number; "last_page": number; "per_page": number; "total": number };
