# Logical database schema
Proposed PostgreSQL schema; use UUID PKs, UTC timestamptz, non-null organization_id on tenant-owned tables, composite tenant foreign keys/unique constraints, RLS from creation with non-owner non-BYPASSRLS request role. Index all scoped queries; use server-verified tenant transaction context. No production migration authorized. Exact retention and deletion policy pending approval; minimize PII and avoid content in analytics/audits.

| Entity | Key fields / constraints |
|---|---|
| Organization | id, name, IANA timezone, hours JSON validated, response_target_minutes positive, config_version, created_at |
| User / Membership | user id, auth identity; membership org+user unique, role owner/member, state, invitation expiry; entitlement check |
| UserPreference | org+user unique, palette_id allowlisted, rail_mode, onboarding_dismissed_at, tone, length, version |
| Lead | org+id unique, name, phone/email optional at least one, service, source_id, source_label, description, owner membership composite FK, lifecycle enum, received_at, first_attempt_at, first_success_at, first_won_at, version, next_action, archived_at; won amount optional integer minor units + ISO currency |
| LeadActivity | org+id, lead FK, actor membership, type, method/outcome enums, occurred_at, recorded_at, notes restricted, operation_id unique per tenant; append-only corrections via explicit events |
| FollowUp | org+id, lead FK, assigned member, due_at, state scheduled/completed/canceled, created_at, version; partial unique active per lead; due derived at read time |
| FormSource | org+id, public opaque ID unique, enabled, allowlisted fields, source label; rate controls |
| Notification | org+id, recipient, followup FK, kind, status, dedupe key, read_at; unique due-event dedupe |
| Subscription | org unique, provider IDs unique, status, entitlement, seat cap, period end, version |
| ProviderEvent / Idempotency | provider event unique; org+actor+operation key unique, digest, status, expiry; conflicting same key different payload rejected |
| AIUsage | org+id, actor, request ID unique, model/prompt version, reserved/actual tokens/cost, policy result, timestamp; no raw content |
| AuditEvent | org where applicable, actor, action, target ID, request ID, time, redacted metadata, append-only protected |
| Onboarding progress | Derive from saved profile/hours, actual lead, enabled form, scheduled follow-up, contact event; persist dismissal/completion milestone separately from business records. |

Indexes: lead(org, lifecycle, received_at), lead(org, owner_id, received_at), followup(org, state, due_at), activity(org, lead_id, occurred_at, id), notification(org, recipient, read_at); constrained tenant-scoped search index after measurement. Money never float. First contact timestamps derived from event outcomes, corrected by audited recomputation; historical period calculations use event history and response target/business-hours snapshot at receipt to prevent retroactive changes. Store snapshot or version pointer on Lead. Define timezone/DST handling and test ambiguous/nonexistent local times. Terminal transition cancels open reminders transactionally. Exactly-once effect via uniqueness and transaction; no claim of exactly-once external transport.

Analytics taxonomy: lead_created, lead_assigned, lead_contact_attempt_recorded, lead_contact_success_recorded, followup_scheduled, followup_overdue (deduped per reminder), lead_status_changed, ai_draft_requested, ai_draft_copied (best-effort client event only, not send), onboarding_step_completed, onboarding_completed, checkout_started, subscription_activated, subscription_canceled. Actor/tenant/event ID/time/source; no message content, contact fields or notes. Define retention, access, deletion and backup expiry; tests for tenant isolation including searches/files/caches, peer and anonymous access, role escalation and owner transfer.
